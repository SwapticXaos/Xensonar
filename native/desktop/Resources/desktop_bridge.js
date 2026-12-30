/* XenSonar Desktop bridge — injected by the native shell at document start; never part of the web build.
   window.__XenDesktop: info / rack / audio settings / MIDI to the native rack, and the optional route of the web
   instrument's audio into the native rack (master inserts, device of choice).
   navigator.requestMIDIAccess is provided by the native MIDI devices in every WebView (see the MIDI section), so the
   hardware-keyboard features keep working. */
(() => {
  'use strict';
  if (window.__XenDesktop) return;
  /* Desktop preview clock: reuse the browser's playhead smoothing, with the
     Web Audio output position as its input for direct Electron previews. */
  if (window.__xenDesktopRuntime === 'electron') {
    const installPreviewClock = () => {
      const base = window.__XenVisualClock;
      if (!base || base.__xenDesktopPreviewClock) return;

      // The scheduling clock advances in render blocks. An output timestamp
      // already relates the audible sample to performance.now(). No extra
      // output latency or render-block correction belongs in that mapping.
      const views = new WeakMap();
      const visualContext = ctx => {
        if (ctx?.__xenSkipDesktopTap !== true || ctx.__xenNative ||
            typeof ctx.getOutputTimestamp !== 'function') return ctx;
        let view = views.get(ctx);
        if (!view) {
          let timestamp;
          view = {
            get state() { return ctx.state; },
            get sampleRate() { return ctx.sampleRate; },
            get currentTime() {
              try {
                const value = ctx.getOutputTimestamp();
                if (Number.isFinite(value?.contextTime) && value.contextTime >= 0 &&
                    Number.isFinite(value.performanceTime) && value.performanceTime > 0) {
                  timestamp = value;
                } else if (!timestamp && value?.contextTime === 0 && value.performanceTime === 0) {
                  return 0; // Chromium has not delivered the first output sample yet.
                }
              } catch { /* use the last valid position, or the browser fallback */ }
              if (!timestamp) return base.audioNow(ctx);
              const maxAge = Math.max(.05, Math.min(.25, ctx.baseLatency || 0) + .025);
              const age = Math.min(maxAge, (performance.now() - timestamp.performanceTime) / 1000);
              return Math.max(0, timestamp.contextTime + (ctx.state === 'running' ? age : 0));
            }
          };
          views.set(ctx, view);
        }
        return view;
      };

      window.__XenVisualClock = Object.freeze({
        ...base,
        __xenDesktopPreviewClock: true,
        create(ctx, start) { return base.create(visualContext(ctx), start); },
        invalidateAnchor(state, ctx, start) { base.invalidateAnchor(state, visualContext(ctx), start); },
        step(state, ctx, start, frame) { return base.step(state, visualContext(ctx), start, frame); },
        // The direct preview view is already in audible sample time. Do not
        // apply speaker latency again, or switch the state's context identity.
        ...(typeof base.stepAudible === 'function' ? {
          stepAudible(state, ctx, start, frame) {
            const view = visualContext(ctx);
            return view !== ctx
              ? base.step(state, view, start, frame)
              : base.stepAudible(state, ctx, start, frame);
          }
        } : {})
      });
    };
    installPreviewClock();
    document.addEventListener('DOMContentLoaded', installPreviewClock, { once: true, capture: true });
    window.addEventListener('load', installPreviewClock, { once: true });
  }
  /* End desktop preview clock */
  /* Dark form controls, persistent scrollbars, and native desktop shell polish (shell only; browser version unchanged). */
  const darkControls = () => {
    const isLinux = /Linux/i.test((navigator && (navigator.platform || navigator.userAgent)) || '');
    const mountTarget = document.head || document.documentElement;
    if (!mountTarget) return;
    let st = document.getElementById('xen-desktop-dark-controls');
    if (st) {
      // Keep this desktop override stylesheet LAST in <head> so page styles (e.g. scrollbar-color !important)
      // never override Linux WebKitGTK scrollbar visibility.
      if (document.head && st.parentNode !== document.head) {
        document.head.appendChild(st);
      } else if (document.head && document.head.lastElementChild !== st) {
        document.head.appendChild(st);
      }
      return;
    }
    st = document.createElement('style'); st.id = 'xen-desktop-dark-controls';
    // DESKTOP-SCROLL-01: Per W3C CSS Scrollbars Level 1, WebKitGTK 2.44+ ignores ::-webkit-scrollbar* whenever
    // scrollbar-color or scrollbar-width is non-auto, falling back to GTK overlay scrollbars that vanish while
    // scrolling. Resetting scrollbar-color/scrollbar-width to auto forces classic non-overlay RenderScrollbar with
    // explicit track/thumb geometry that remains crisp and visible before, during, and after scrolling.
    const linuxScrollbars = isLinux
      ? ' html,body,.xen-lane-controls,.xen-stamp-gallery-grid,.xen-eq-flyout,.xen-meta-library-list,.xen-package-selection-panel,.xen-archive-inventory,.f35634-region-list,.xwe-scratch-actions{scrollbar-color:auto !important;scrollbar-width:auto !important}'
        + ' ::-webkit-scrollbar{width:11px !important;height:11px !important;display:block !important;visibility:visible !important;opacity:1 !important;background-color:#070a0f !important}'
        + ' ::-webkit-scrollbar-track{background-color:#070a0f !important;box-shadow:inset 1px 0 0 rgba(148,163,184,0.08) !important}'
        + ' ::-webkit-scrollbar-thumb{background-color:#3f7178 !important;border:2px solid #070a0f !important;border-radius:999px !important;min-height:36px !important;min-width:36px !important;visibility:visible !important;opacity:1 !important}'
        + ' ::-webkit-scrollbar-thumb:hover{background-color:#569ca4 !important}'
        + ' ::-webkit-scrollbar-thumb:active{background-color:#72bfc8 !important}'
        + ' ::-webkit-scrollbar-corner{background-color:#070a0f !important}'
        + ' ::-webkit-scrollbar-button{display:none !important;width:0 !important;height:0 !important}'
        + ' .xen-lane-controls::-webkit-scrollbar,.xen-stamp-gallery-grid::-webkit-scrollbar,.xen-eq-flyout::-webkit-scrollbar,.xen-meta-library-list::-webkit-scrollbar,.xen-package-selection-panel::-webkit-scrollbar,.xen-archive-inventory::-webkit-scrollbar,.f35634-region-list::-webkit-scrollbar,.xwe-scratch-actions::-webkit-scrollbar{width:9px !important;height:9px !important}'
        + ' .f351-dialog .f351-side-dock::-webkit-scrollbar,.xmt .tracks::-webkit-scrollbar{width:0 !important;height:0 !important;display:none !important}'
      : '';
    // Dark canvas base prevents white startup/resize flashes; resizing class suspends CSS transitions for crisp frame-locked drags.
    // DESKTOP-DRAG-01: Native compositor app-region drag enables frameless window movement on Linux Wayland
    // (where BrowserWindow.setPosition is a protocol no-op) as well as X11, macOS, and Windows.
    st.textContent = ':root{color-scheme:dark;background-color:#050608}'
      + ' html,body{background-color:#050608;overscroll-behavior:none}'
      + ' select option,select optgroup{background-color:#0b0f14;color:#e5e7eb}'
      + ' [data-xen-drag-zone]{-webkit-app-region:drag;app-region:drag}'
      + ' [data-xen-drag-zone] :is(button,a,select,input,textarea,label,[role=button],[role=menu],[role=dialog],[contenteditable=true],[data-xen-no-drag]){-webkit-app-region:no-drag;app-region:no-drag}'
      + ' [data-xen-drag-zone] :is(button,a,select,input,label,[role=button]){cursor:pointer}'
      + ' html.xen-desktop-resizing,html.xen-desktop-resizing *{transition:none !important;scroll-behavior:auto !important}'
      + linuxScrollbars;
    mountTarget.appendChild(st);
  };
  if (document.documentElement) darkControls(); else document.addEventListener('readystatechange', darkControls, { once: true });
  document.addEventListener('DOMContentLoaded', darkControls, { once: true });
  window.addEventListener('load', darkControls, { once: true });

  /* DESKTOP-SHELL-02: Smooth visual resizing — temporarily disable CSS transitions while the window border is dragged
     so panels snap crisply to new bounds without sluggish rubber-band lag or compositor re-raster storms. */
  {
    let resizeTimer = 0;
    const onResize = () => {
      const root = document.documentElement;
      if (root && root.classList && !root.classList.contains('xen-desktop-resizing')) {
        root.classList.add('xen-desktop-resizing');
      }
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resizeTimer = 0;
        const r = document.documentElement;
        if (r && r.classList) r.classList.remove('xen-desktop-resizing');
      }, 140);
    };
    window.addEventListener('resize', onResize, { passive: true });
  }

  /* DESKTOP-SHELL-03: Native desktop hygiene — suppress browser-only context menu on non-editable UI chrome
     (keep native menu in text inputs and when text is selected), block accidental drag-drop navigation away from the app,
     and ignore browser mouse Back/Forward buttons (3/4). */
  document.addEventListener('contextmenu', (ev) => {
    if (ev.defaultPrevented) return;
    const t = ev.target;
    if (t && t.closest && t.closest('input,textarea,[contenteditable="true"],[contenteditable=""]')) return;
    try {
      const sel = window.getSelection && window.getSelection();
      if (sel && String(sel).trim().length > 0) return;
    } catch (_) {}
    ev.preventDefault();
  });
  window.addEventListener('dragover', (ev) => {
    if (!ev.defaultPrevented) ev.preventDefault();
  });
  window.addEventListener('drop', (ev) => {
    if (!ev.defaultPrevented) ev.preventDefault();
  });
  window.addEventListener('mouseup', (ev) => {
    if (ev && (ev.button === 3 || ev.button === 4)) ev.preventDefault();
  }, true);

  /* DESKTOP-SHELL-04: Browser-parity UI zoom (Ctrl+ / Ctrl- / Ctrl+0, persisted) and accidental-reload guard
     (blocks plain Ctrl+R / F5 so a studio session is never wiped by mistake; Ctrl+Shift+R still reloads). */
  const ZOOM_KEY = 'xensonar.desktop.zoom.v1';
  let currentZoom = (() => {
    try {
      const z = parseFloat(localStorage.getItem(ZOOM_KEY) || '1');
      return Number.isFinite(z) && z >= 0.75 && z <= 1.5 ? z : 1;
    } catch (_) { return 1; }
  })();
  const applyZoom = (z) => {
    const clamped = Math.round(Math.max(0.75, Math.min(1.5, Number(z) || 1)) * 20) / 20;
    currentZoom = clamped;
    try { localStorage.setItem(ZOOM_KEY, String(clamped)); } catch (_) {}
    if (document.documentElement) {
      document.documentElement.style.zoom = clamped === 1 ? '' : String(clamped);
    }
    return clamped;
  };
  if (currentZoom !== 1) {
    if (document.documentElement) applyZoom(currentZoom);
    else document.addEventListener('DOMContentLoaded', () => applyZoom(currentZoom), { once: true });
  }
  window.addEventListener('keydown', (ev) => {
    if (!ev) return;
    const mod = ev.ctrlKey || ev.metaKey;
    if ((ev.key === 'F5' && !ev.shiftKey) || (mod && !ev.altKey && !ev.shiftKey && (ev.key === 'r' || ev.key === 'R'))) {
      ev.preventDefault();
      return;
    }
    if (mod && !ev.altKey) {
      if (ev.key === '+' || ev.key === '=' || ev.code === 'NumpadAdd') {
        ev.preventDefault();
        applyZoom(currentZoom + 0.05);
      } else if (ev.key === '-' || ev.key === '_' || ev.code === 'NumpadSubtract') {
        ev.preventDefault();
        applyZoom(currentZoom - 0.05);
      } else if (ev.key === '0' || ev.code === 'Numpad0') {
        ev.preventDefault();
        applyZoom(1);
      }
    }
  }, true);
  /* Page errors from the very start, for the self-test report (window.__xenDesktopErrors, at most 30). */
  const errs = window.__xenDesktopErrors = [];
  const note = (kind, e) => { if (errs.length < 30) errs.push(kind + ': ' + String(e && (e.stack || e.message) || e).slice(0, 600)); };
  window.addEventListener('error', ev => note('error', ev.error || ev.message), true);
  window.addEventListener('unhandledrejection', ev => note('rejection', ev.reason));
  const backend = () => window.__JUCE__ && window.__JUCE__.backend;
  let nextId = 1 << 24, hooked = false;
  const pending = new Map(), listeners = new Map();
  /* WebKitGTK hands the message to JUCE as a C string that JUCE reads as ASCII: non-ASCII text (names with umlauts,
     dashes) would arrive garbled. Escaping it inside the JSON (\uXXXX, valid only within string literals, the only
     place JSON allows it) keeps every character intact on every platform. */
  const asciiJson = () => {
    const j = window.__JUCE__;
    if (!j || typeof j.postMessage !== 'function' || j.postMessage.__xenAscii) return;
    const post = j.postMessage;
    const wrapped = function (message) {
      return post.call(this, typeof message === 'string' && /[^\x00-\x7f]/.test(message)
        ? message.replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
        : message);
    };
    wrapped.__xenAscii = true;
    j.postMessage = wrapped;
  };
  const hook = () => {
    asciiJson();
    if (hooked) return true;
    const b = backend();
    if (!b) return false;
    b.addEventListener('__juce__complete', p => { const r = pending.get(p.promiseId); if (r) { pending.delete(p.promiseId); r(p.result); } });
    b.addEventListener('xenMidiIn', p => { for (const fn of listeners.get('midi') || []) fn(p); });
    b.addEventListener('xenMidiPortsChanged', p => { for (const fn of listeners.get('midiPortsChanged') || []) fn(p); });
    b.addEventListener('xenRack', p => { for (const fn of listeners.get('rack') || []) fn(p); });
    b.addEventListener('xenWindowState', p => { for (const fn of listeners.get('windowState') || []) fn(p); });
    b.addEventListener('xenWavePluginChanged', p => { for (const fn of listeners.get('wavePlugin') || []) fn(p); });
    b.addEventListener('xenWebAudioChanged', p => {
      if (p && typeof p === 'object') window.__xenWebAudioBuffer = p;
      for (const fn of listeners.get('webAudioChanged') || []) fn(p);
    });
    b.addEventListener('xenUpdateProgress', p => { for (const fn of listeners.get('updateProgress') || []) fn(p); });
    b.addEventListener('xenUpdateAvailable', p => { for (const fn of listeners.get('updateAvailable') || []) fn(p); });
    b.addEventListener('xenUpdateApplied', p => { for (const fn of listeners.get('updateApplied') || []) fn(p); });
    b.addEventListener('xenUpdateRolledBack', p => { for (const fn of listeners.get('updateRolledBack') || []) fn(p); });
    hooked = true;
    return true;
  };
  const call = (name, ...params) => new Promise(resolve => {
    if (!hook()) { resolve(undefined); return; }
    const id = nextId++;
    pending.set(id, resolve);
    backend().emitEvent('__juce__invoke', { name, params, resultId: id });
  });
  const on = (kind, fn) => { if (!listeners.has(kind)) listeners.set(kind, new Set()); listeners.get(kind).add(fn); hook(); return () => listeners.get(kind).delete(fn); };

  /* ---------- native file save, <a download>, and showSaveFilePicker ---------- */
  /* WebKitGTK inside JUCE does not wire WebKit's download-started signal, so <a download href="blob:..."> would
     silently do nothing. Streaming the Blob over loopback POST /__xen_save with the per-session token opens the
     OS native Save dialog (GTK / XDG Portal on Linux) without Base64 overhead or size limits. */
  const saveFileNative = async (name, data, extraHeaders = {}) => {
    const safeName = String(name || 'xensonar-export');
    if (typeof window.__xenElectronSaveFile === 'function') {
      const blob = data instanceof Blob ? data : new Blob([data == null ? '' : data]);
      const buf = new Uint8Array(await blob.arrayBuffer());
      return window.__xenElectronSaveFile(safeName, buf, extraHeaders || {});
    }
    const token = window.__xenDesktopToken || '';
    if (!token) return { ok: false, error: 'missing desktop token' };
    const blob = data instanceof Blob ? data : new Blob([data == null ? '' : data]);
    const resp = await fetch('/__xen_save?name=' + encodeURIComponent(safeName), {
      method: 'POST',
      headers: Object.assign({ 'X-Xen-Token': token, 'Content-Type': 'application/octet-stream' }, extraHeaders),
      body: blob
    });
    try { return await resp.json(); } catch (_) { return { ok: resp.ok }; }
  };

  /* Native C++ multi-threaded audio file decoder (WAV/RF64/FLAC/AIFF/Ogg via JUCE AudioFormatManager):
     bypasses WebKitGTK's GStreamer pipeline and decodes lossless studio files directly into planar Float32. */
  const decodeAudioNative = async (input, name = '') => {
    const token = window.__xenDesktopToken || '';
    if (!token || typeof fetch !== 'function') return null;
    let body = input;
    if (ArrayBuffer.isView(input)) {
      body = (input.byteOffset === 0 && input.byteLength === input.buffer.byteLength)
        ? input.buffer : input.slice().buffer;
    }
    const qs = name ? ('?name=' + encodeURIComponent(String(name))) : '';
    const resp = await fetch('/__xen_decode' + qs, {
      method: 'POST',
      headers: { 'X-Xen-Token': token, 'Content-Type': 'application/octet-stream' },
      body
    });
    if (!resp.ok) return null;
    const sr = Number(resp.headers.get('x-xen-sample-rate')) || 0;
    const numCh = Number(resp.headers.get('x-xen-channels')) || 0;
    const frames = Number(resp.headers.get('x-xen-frames')) || 0;
    if (!sr || numCh < 1 || numCh > 2 || frames <= 0) return null;
    const ab = await resp.arrayBuffer();
    const f32 = new Float32Array(ab);
    if (f32.length < numCh * frames) return null;
    const channels = [];
    for (let c = 0; c < numCh; c++) {
      channels.push(f32.subarray(c * frames, (c + 1) * frames));
    }
    return {
      channels,
      sampleRate: sr,
      frames,
      format: resp.headers.get('x-xen-format') || '',
      engine: resp.headers.get('x-xen-engine') || 'native-cpp'
    };
  };

  /* Native C++ offline VST3 / LV2 / AU audio processor for the Wave Editor Effect Chain & Spectral FX-Brush.
     Request framing: [uint32 LE metaLen][UTF-8 JSON metadata][0..3 pad bytes to 4-byte align][planar Float32 PCM]. */
  const renderWavePluginNative = async (opts = {}) => {
    const token = window.__xenDesktopToken || '';
    if (!token || typeof fetch !== 'function') throw new Error('Desktop VST bridge unavailable.');
    const chs = Array.isArray(opts.channels) ? opts.channels : [];
    const numCh = Math.min(2, chs.length);
    if (numCh < 1 || !chs[0] || !chs[0].length || (numCh === 2 && (!chs[1] || !chs[1].length))) {
      throw new Error('Empty audio input for VST render.');
    }
    const len = numCh === 2 ? Math.min(chs[0].length, chs[1].length) : chs[0].length;
    const sr = Number(opts.sampleRate) || 48000;
    const metaObj = {
      pluginId: String(opts.pluginId || ''),
      stageKey: String(opts.stageKey || ''),
      stateB64: String(opts.stateB64 || ''),
      sr,
      ch: numCh,
      len,
      tailSec: opts.tailSec == null ? -1 : Number(opts.tailSec)
    };
    const metaBytes = new TextEncoder().encode(JSON.stringify(metaObj));
    const pcmOffset = (4 + metaBytes.length + 3) & ~3;
    const pcmBytes = numCh * len * 4;
    const payload = new ArrayBuffer(pcmOffset + pcmBytes);
    new DataView(payload).setUint32(0, metaBytes.length, true);
    new Uint8Array(payload, 4, metaBytes.length).set(metaBytes);
    const pcmView = new Float32Array(payload, pcmOffset, numCh * len);
    for (let c = 0; c < numCh; c++) {
      pcmView.set(chs[c].length === len ? chs[c] : chs[c].subarray(0, len), c * len);
    }
    const resp = await fetch('/__xen_vst_render', {
      method: 'POST',
      headers: { 'X-Xen-Token': token, 'Content-Type': 'application/octet-stream' },
      body: payload,
      signal: opts.signal
    });
    if (!resp.ok) {
      let msg = 'Native VST render failed (' + resp.status + ')';
      try {
        const j = await resp.json();
        if (j && j.error) msg = String(j.error);
      } catch (_) {}
      throw new Error(msg);
    }
    const outCh = Number(resp.headers.get('x-xen-channels')) || numCh;
    const outFrames = Number(resp.headers.get('x-xen-frames')) || 0;
    if (outFrames <= 0 || outCh < 1 || outCh > 2) throw new Error('Native VST render returned empty audio.');
    const ab = await resp.arrayBuffer();
    const f32 = new Float32Array(ab);
    if (f32.length < outCh * outFrames) throw new Error('Native VST render truncated PCM.');
    const outChannels = [];
    for (let c = 0; c < outCh; c++) {
      outChannels.push(new Float32Array(f32.subarray(c * outFrames, (c + 1) * outFrames)));
    }
    return {
      channels: outChannels,
      frames: outFrames,
      latencySamples: Number(resp.headers.get('x-xen-latency')) || 0,
      tailFrames: Number(resp.headers.get('x-xen-tail-frames')) || 0,
      pluginName: resp.headers.get('x-xen-plugin') || '',
      engine: resp.headers.get('x-xen-engine') || 'native-vst'
    };
  };
  const blobUrlRegistry = new Map();
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof URL.revokeObjectURL === 'function') {
    const nativeCreateObjectURL = URL.createObjectURL.bind(URL);
    const nativeRevokeObjectURL = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = function (obj) {
      const url = nativeCreateObjectURL(obj);
      if (typeof url === 'string' && url.startsWith('blob:') && obj && (typeof Blob === 'undefined' || obj instanceof Blob || typeof obj.arrayBuffer === 'function')) {
        blobUrlRegistry.set(url, obj);
      }
      return url;
    };
    URL.revokeObjectURL = function (url) {
      blobUrlRegistry.delete(url);
      return nativeRevokeObjectURL(url);
    };
  }
  const triggerBlobDownload = (href, suggestedName) => {
    if (!href || (!href.startsWith('blob:') && !href.startsWith('data:'))) return false;
    const capturedBlob = href.startsWith('blob:') ? blobUrlRegistry.get(href) : null;
    const name = suggestedName || 'xensonar-export';
    const blobPromise = capturedBlob ? Promise.resolve(capturedBlob) : fetch(href).then(r => r.blob());
    blobPromise.then(b => saveFileNative(name, b))
      .catch(err => console.warn('[xensonar-desktop] download save failed', err));
    return true;
  };
  if (typeof HTMLAnchorElement !== 'undefined' && HTMLAnchorElement.prototype && typeof HTMLAnchorElement.prototype.click === 'function') {
    const nativeAnchorClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this && this.hasAttribute && this.hasAttribute('download')) {
        const href = this.getAttribute('href') || this.href || '';
        if (triggerBlobDownload(href, this.getAttribute('download') || 'xensonar-export')) return;
      }
      return nativeAnchorClick.apply(this, arguments);
    };
  }
  const isExternalHttpUrl = (raw) => {
    if (!raw || typeof raw !== 'string') return null;
    try {
      const u = new URL(raw, location.href);
      if ((u.protocol === 'http:' || u.protocol === 'https:') && u.origin !== location.origin) return u.href;
    } catch (_) {}
    return null;
  };
  document.addEventListener('click', (ev) => {
    const a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a) return;
    const href = a.getAttribute('href') || a.href || '';
    if (a.hasAttribute('download') && (href.startsWith('blob:') || href.startsWith('data:'))) {
      ev.preventDefault();
      ev.stopPropagation();
      triggerBlobDownload(href, a.getAttribute('download') || 'xensonar-export');
      return;
    }
    const ext = isExternalHttpUrl(href);
    if (ext && (a.target === '_blank' || ext !== location.href)) {
      ev.preventDefault();
      call('xenOpenExternal', ext);
    }
  }, true);
  if (typeof window.open === 'function') {
    const nativeOpen = window.open.bind(window);
    window.open = function (url) {
      const ext = isExternalHttpUrl(String(url || ''));
      if (ext) { call('xenOpenExternal', ext); return null; }
      return nativeOpen.apply(window, arguments);
    };
  }
  if (typeof window.showSaveFilePicker !== 'function') {
    window.showSaveFilePicker = async function (opts = {}) {
      let writtenBlob = null;
      const handle = {
        kind: 'file',
        name: (opts && opts.suggestedName) || 'xensonar-export',
        async createWritable() {
          const chunks = [];
          return {
            async write(data) {
              if (data && typeof data === 'object' && data.type === 'write' && 'data' in data) chunks.push(data.data);
              else if (data != null) chunks.push(data);
            },
            async close() {
              writtenBlob = new Blob(chunks);
              const res = await saveFileNative(handle.name, writtenBlob);
              if (!res || res.cancelled) throw new DOMException('The user aborted a request.', 'AbortError');
              if (!res.ok) throw new Error(res.error || 'Could not save file');
              if (res.name) handle.name = res.name;
            },
            async abort() { chunks.length = 0; writtenBlob = null; }
          };
        },
        async getFile() {
          return new File([writtenBlob || new Blob([])], handle.name);
        }
      };
      return handle;
    };
  }

  /* ---------- native clipboard parity ---------- */
  {
    const webClip = navigator.clipboard;
    const desktopClipboard = {
      async writeText(text) {
        const s = String(text == null ? '' : text);
        await call('xenClipboardWrite', s);
        if (webClip && typeof webClip.writeText === 'function') {
          try { Promise.resolve(webClip.writeText(s)).catch(() => {}); } catch (_) {}
        }
      },
      async readText() {
        const nativeText = await call('xenClipboardRead');
        if (typeof nativeText === 'string') return nativeText;
        if (webClip && typeof webClip.readText === 'function') return webClip.readText();
        return '';
      }
    };
    try {
      Object.defineProperty(navigator, 'clipboard', { value: desktopClipboard, configurable: true });
    } catch (_) {
      if (webClip) {
        try { webClip.writeText = desktopClipboard.writeText; webClip.readText = desktopClipboard.readText; } catch (__) {}
      }
    }
  }

  /* ---------- audio route: web instrument ► native rack ---------- */
  /* Default: DIRECT everywhere (DESKTOP-LAT-02). Measured end to end on Linux, note to sound server: the route 89 ms,
     DIRECT 92 ms with WebKitGTK's stock GStreamer sink, DIRECT 42 ms with the shell's low-latency sink (Chromium on the
     same machine: 40 ms). The route is for playing the web instrument through native plug-ins / another device; it
     adds the rack's cushion. A choice once made is kept (key v2: the Linux default of 0.1.1 is not carried over). */
  const ROUTE_KEY = 'xensonar.desktop.route-to-native.v2';
  let routeOn = (() => { try { return localStorage.getItem(ROUTE_KEY) === '1'; } catch (_) { return false; } })();
  const taps = new WeakMap(), allTaps = new Set();
  const nativeConnect = AudioNode.prototype.connect, nativeDisconnect = AudioNode.prototype.disconnect;
  const TAP_SRC = `class XenDesktopTap extends AudioWorkletProcessor{constructor(){super();this.n=256;this.pool=[];this.buf=new Float32Array(this.n*2);this.i=0;this.on=false;
    this.port.onmessage=e=>{const d=e&&e.data;if(!d)return;if(d.recycle instanceof Float32Array){if(d.recycle.length===this.n*2&&this.pool.length<8)this.pool.push(d.recycle);return}
      this.on=!!d.on;if(!this.on)this.i=0}}
    process(inputs,outputs){const x=inputs[0];if(this.on&&x&&x.length){const L=x[0],R=x[1]||x[0];for(let k=0;k<L.length;k++){this.buf[this.i++]=L[k];this.buf[this.i++]=R[k];
      if(this.i>=this.buf.length){this.port.postMessage(this.buf,[this.buf.buffer]);this.buf=this.pool.pop()||new Float32Array(this.n*2);this.i=0}}}return true}}
    registerProcessor('xen-desktop-tap',XenDesktopTap);`;
  const tapUrl = URL.createObjectURL(new Blob([TAP_SRC], { type: 'text/javascript' }));
  // Strict FIFO over HTTP/1.1 Keep-Alive: 1 in-flight POST + pending coalescing guarantees
  // 256-frame audio blocks can never arrive out-of-order across LocalServer's 16-thread pool.
  const MAX_PCM_IN_FLIGHT = 1;
  const MAX_PCM_PENDING = 4;
  let streamSeq = 0;
  const b64 = f32 => { const u = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  function releaseTap(ctx) {
    if (!ctx) return;
    const t = taps.get(ctx);
    if (!t) return;
    t.closed = true;
    taps.delete(ctx);
    allTaps.delete(t);
    if (t.pcmPending) t.pcmPending.length = 0;
    t.pcmScratch = null;
    t.recycle = null;
    if (t.onStateChange && typeof ctx.removeEventListener === 'function') {
      try { ctx.removeEventListener('statechange', t.onStateChange); } catch (_) {}
      t.onStateChange = null;
    }
    if (t.node) {
      const node = t.node;
      t.node = null;
      try { node.port.postMessage({ on: false }); } catch (_) {}
      try { node.port.onmessage = null; } catch (_) {}
      try { node.port.close?.(); } catch (_) {}
      try { nativeDisconnect.call(node); } catch (_) {}
    }
    try { nativeDisconnect.call(t.input); } catch (_) {}
    try { nativeDisconnect.call(t.pass); } catch (_) {}
  }
  function ensureTapWorklet(t) {
    if (!t || t.closed || t.ctx?.state === 'closed' || t.node || t.loading || !t.ctx?.audioWorklet) return;
    t.loading = true;
    t.ctx.audioWorklet.addModule(tapUrl).then(() => {
      if (t.closed || t.ctx?.state === 'closed' || taps.get(t.ctx) !== t) {
        t.loading = false;
        return;
      }
      const node = new AudioWorkletNode(t.ctx, 'xen-desktop-tap', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' });
      const recycle = f32 => {
        if (t.closed || !t.node || !(f32 instanceof Float32Array) || !f32.buffer.byteLength) return;
        try { node.port.postMessage({ recycle: f32 }, [f32.buffer]); } catch (_) {}
      };
      t.recycle = recycle;
      const pcmUrl = '/__xen_pcm?id=' + encodeURIComponent(t.id) + '&sr=' + encodeURIComponent(String(t.ctx.sampleRate));
      const flushElectronPcm = () => {
        if (t.closed || t.ctx?.state === 'closed' || !routeOn || !t.pcmPending.length) return;
        if (t.inFlight >= MAX_PCM_IN_FLIGHT) return;
        const headers = t.pcmHeaders || (t.pcmHeaders = { 'X-Xen-Token': window.__xenDesktopToken, 'Content-Type': 'application/octet-stream' });
        if (t.pcmPending.length === 1) {
          // Zero-copy fast path: stream AudioWorklet Float32Array directly and recycle on completion.
          const f32 = t.pcmPending.shift();
          t.inFlight++;
          fetch(pcmUrl, { method: 'POST', headers, body: f32 })
            .catch(() => {})
            .finally(() => {
              recycle(f32);
              t.inFlight = Math.max(0, t.inFlight - 1);
              if (t.pcmPending.length) flushElectronPcm();
            });
          return;
        }
        // Coalesce queued chunks into a single reusable scratch Float32Array (zero per-chunk heap churn).
        let totalFloats = 0;
        for (let i = 0; i < t.pcmPending.length; i++) totalFloats += t.pcmPending[i].length;
        if (!t.pcmScratch || t.pcmScratch.length < totalFloats) {
          t.pcmScratch = new Float32Array(totalFloats);
        }
        let off = 0;
        while (t.pcmPending.length) {
          const ch = t.pcmPending.shift();
          t.pcmScratch.set(ch, off);
          off += ch.length;
          recycle(ch);
        }
        const slice = t.pcmScratch.subarray(0, off);
        t.inFlight++;
        fetch(pcmUrl, { method: 'POST', headers, body: slice })
          .catch(() => {})
          .finally(() => {
            t.inFlight = Math.max(0, t.inFlight - 1);
            if (t.pcmPending.length) flushElectronPcm();
          });
      };
      node.port.onmessage = e => {
        const f32 = e.data;
        if (t.closed || t.ctx?.state === 'closed' || !routeOn) {
          recycle(f32);
          return;
        }
        if (window.__xenDesktopRuntime === 'electron' && window.__xenDesktopToken && typeof fetch === 'function') {
          if (t.inFlight >= MAX_PCM_IN_FLIGHT) {
            if (t.pcmPending.length >= MAX_PCM_PENDING) {
              recycle(t.pcmPending.shift());
            }
            t.pcmPending.push(f32);
            return;
          }
          t.pcmPending.push(f32);
          flushElectronPcm();
          return;
        }
        const b = backend();
        if (b && routeOn) b.emitEvent('xenPcm', { id: t.id, sr: t.ctx.sampleRate, data: b64(f32) });
        recycle(f32);
      };
      nativeConnect.call(t.input, node);
      t.node = node;
      applyRoute(t);
    }).catch(err => { t.loading = false; console.warn('[xensonar-desktop] tap unavailable', err); });
  }
  function tapFor(ctx) {
    if (!ctx || ctx.state === 'closed') return null;
    let t = taps.get(ctx);
    if (t) return t;
    const input = ctx.createGain(), pass = ctx.createGain();
    nativeConnect.call(input, pass); nativeConnect.call(pass, ctx.destination);
    const onStateChange = () => { if (ctx.state === 'closed') releaseTap(ctx); };
    if (typeof ctx.addEventListener === 'function') {
      try { ctx.addEventListener('statechange', onStateChange); } catch (_) {}
    }
    t = { ctx, input, pass, node: null, loading: false, closed: false, inFlight: 0, pcmPending: [], pcmScratch: null, pcmHeaders: null, recycle: null, onStateChange, id: 'ctx' + (++streamSeq) };
    taps.set(ctx, t); allTaps.add(t);
    if (routeOn) ensureTapWorklet(t);
    return t;
  }
  function applyRoute(t) {
    if (!t || t.closed || t.ctx?.state === 'closed') {
      releaseTap(t?.ctx);
      return;
    }
    if (routeOn && !t.node) ensureTapWorklet(t);
    const live = routeOn && !!t.node;
    const g = t.pass.gain, now = t.ctx.currentTime;   // a short ramp: switching does not click
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(live ? 0 : 1, now + 0.02);
    if (!live && t.pcmPending && t.pcmPending.length) {
      const queued = t.pcmPending.splice(0);
      if (typeof t.recycle === 'function') {
        for (let i = 0; i < queued.length; i++) t.recycle(queued[i]);
      }
    }
    if (t.node) t.node.port.postMessage({ on: live });
  }
  const wrapContextClose = (Ctor) => {
    if (typeof Ctor === 'function' && Ctor.prototype && typeof Ctor.prototype.close === 'function' && !Ctor.prototype.close.__xenTapWrapped) {
      const nativeClose = Ctor.prototype.close;
      const wrappedClose = function () {
        releaseTap(this);
        return nativeClose.apply(this, arguments);
      };
      wrappedClose.__xenTapWrapped = true;
      Ctor.prototype.close = wrappedClose;
    }
  };
  if (typeof AudioContext !== 'undefined') wrapContextClose(AudioContext);
  if (typeof webkitAudioContext !== 'undefined') wrapContextClose(webkitAudioContext);
  // Only realtime contexts are tapped: an OfflineAudioContext renders a file and must reach its own destination,
  // and the hidden MediaStream bridge context of native_audio_shim must stay silent and untapped.
  const tappable = (dest, ctx) => dest && typeof AudioDestinationNode !== 'undefined' && dest instanceof AudioDestinationNode
    && dest.context === ctx && !ctx.__xenSkipDesktopTap
    && !(typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext);
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (tappable(dest, this.context)) {
      const t = tapFor(this.context);
      if (t) { nativeConnect.call(this, t.input, ...rest); return dest; }
    }
    return nativeConnect.call(this, dest, ...rest);
  };
  AudioNode.prototype.disconnect = function (dest, ...rest) {
    if (tappable(dest, this.context) && taps.has(this.context)) return nativeDisconnect.call(this, taps.get(this.context).input, ...rest);
    return nativeDisconnect.call(this, dest, ...rest);
  };

  /* ---------- Web MIDI from the native devices, in every WebView ----------
     WebKit (macOS, Linux) has no Web MIDI at all. WebView2 (Windows) has one, but it asks for a permission nobody can
     answer in the shell (requestMIDIAccess never settles), and a Windows MIDI device opens in one process only: the
     shell already holds them for the rack. So the page always gets the native devices plus the virtual output
     "XenSonar Native Rack"; the WebView's own implementation stays reachable as navigator.__xenWebMidi. */
  if (typeof navigator.requestMIDIAccess === 'function') navigator.__xenWebMidi = navigator.requestMIDIAccess.bind(navigator);
  {
    class Port extends EventTarget {
      constructor(info, type) { super(); Object.assign(this, { id: info.id, name: info.name, manufacturer: '', version: '', type, state: 'connected', connection: 'open' }); this.onmidimessage = null; this.onstatechange = null; }
      open() { this.connection = 'open'; return Promise.resolve(this); }
      close() { this.connection = 'closed'; return Promise.resolve(this); }
    }
    class Input extends Port {}
    class Output extends Port { send(data) { if (this.connection === 'closed') return; call('xenMidiSend', this.id, Array.from(data)); } clear() {} }
    const midiClients = new Set();
    const midiCleanupRegistry = typeof FinalizationRegistry === 'function'
      ? new FinalizationRegistry(ref => { midiClients.delete(ref); })
      : null;
    let midiSubscribed = false;
    const dispatchMidiStateChange = (entry, port) => {
      const portEv = new Event('statechange');
      portEv.port = port;
      if (typeof port.onstatechange === 'function') port.onstatechange(portEv);
      port.dispatchEvent(portEv);
      const access = entry.accessRef && (typeof entry.accessRef.deref === 'function' ? entry.accessRef.deref() : entry.accessRef);
      if (access) {
        const accessEv = new Event('statechange');
        accessEv.port = port;
        if (typeof access.onstatechange === 'function') access.onstatechange(accessEv);
        access.dispatchEvent(accessEv);
      }
    };
    const syncMidiPortMap = (entry, map, nextList, Ctor, type) => {
      const nextById = new Map();
      for (const info of (Array.isArray(nextList) ? nextList : [])) {
        if (info && info.id) nextById.set(info.id, info);
      }
      for (const [id, port] of [...map.entries()]) {
        if (!nextById.has(id)) {
          map.delete(id);
          port.state = 'disconnected';
          port.connection = 'closed';
          dispatchMidiStateChange(entry, port);
        }
      }
      for (const [id, info] of nextById.entries()) {
        const existing = map.get(id);
        if (!existing) {
          const port = new Ctor(info, type);
          if (type === 'input') port.__xenMidiRecord = entry;
          map.set(id, port);
          dispatchMidiStateChange(entry, port);
        } else if (info.name && existing.name !== info.name) {
          existing.name = info.name;
        }
      }
    };
    const ensureMidiSubscription = () => {
      if (midiSubscribed) return;
      midiSubscribed = true;
      on('midi', m => {
        for (const ref of [...midiClients]) {
          const entry = typeof ref.deref === 'function' ? ref.deref() : ref;
          if (!entry) { midiClients.delete(ref); continue; }
          const port = entry.inputs.get(m.id);
          if (!port || port.connection === 'closed') continue;
          const ev = new Event('midimessage');
          ev.data = new Uint8Array(m.data);
          if (typeof port.onmidimessage === 'function') port.onmidimessage(ev);
          port.dispatchEvent(ev);
        }
      });
      on('midiPortsChanged', list => {
        const nextInputs = list && Array.isArray(list.inputs) ? list.inputs : [];
        const nextOutputs = list && Array.isArray(list.outputs) ? list.outputs : [];
        for (const ref of [...midiClients]) {
          const entry = typeof ref.deref === 'function' ? ref.deref() : ref;
          if (!entry) { midiClients.delete(ref); continue; }
          syncMidiPortMap(entry, entry.inputs, nextInputs, Input, 'input');
          syncMidiPortMap(entry, entry.outputs, nextOutputs, Output, 'output');
        }
      });
    };
    navigator.requestMIDIAccess = async function () {
      ensureMidiSubscription();
      const list = (await call('xenMidiPorts')) || { inputs: [], outputs: [] };
      const inputs = new Map(list.inputs.map(p => [p.id, new Input(p, 'input')]));
      const outputs = new Map(list.outputs.map(p => [p.id, new Output(p, 'output')]));
      const access = new EventTarget();
      const accessRef = typeof WeakRef === 'function' ? new WeakRef(access) : access;
      const record = { inputs, outputs, accessRef };
      for (const port of inputs.values()) port.__xenMidiRecord = record;
      access.__xenMidiRecord = record;
      const ref = typeof WeakRef === 'function' ? new WeakRef(record) : record;
      midiClients.add(ref);
      if (midiCleanupRegistry) midiCleanupRegistry.register(record, ref);
      Object.assign(access, { inputs, outputs, sysexEnabled: true, onstatechange: null });
      return access;
    };
  }

  window.__XenDesktop = Object.freeze({
    isDesktop: true,
    shell: window.__xenDesktopRuntime === 'electron' ? 'chromium' : 'webview',
    edition: window.__xenDesktopEdition || { kind: 'desktop', label: 'Desktop App', shortLabel: 'Desktop', managedUpdates: false },
    token: window.__xenDesktopToken || '',
    info: () => call('xenDesktopInfo'),
    openRack: () => call('xenOpenRack'),
    audioSettings: () => call('xenAudioSettings'),
    scanPlugins: () => call('xenScanPlugins'),
    /* PRO-AUDIO-01 / 02: live JACK / ALSA / WASAPI / CoreAudio backend switching + external/JACK rack input monitor */
    audioBackends: (switchTo = '') => call('xenAudioBackends', switchTo || ''),
    inputMonitor: (enable) => typeof enable === 'boolean' ? call('xenInputMonitor', enable) : call('xenInputMonitor'),
    /* Native C++ multi-threaded lossless/audio decoder (WAV/RF64/FLAC/AIFF/Ogg) */
    decodeAudio: (input, name) => decodeAudioNative(input, name),
    /* Browser-parity persisted UI zoom (0.75 .. 1.5) */
    zoom: (val) => val == null ? currentZoom : applyZoom(val),
    /* MIDI into the native rack's instrument slots: type noteOn / noteOff / pitchBend / cc / allNotesOff */
    midi: (type, channel, a = 0, b = 0) => call('xenRackMidi', type, channel, a, b),
    /* Polyphonic microtonal MPE per instrument slot (exact Hz -> MIDI + 14-bit pitch-bend on member channels 2..16) */
    mpe: Object.freeze({
      noteOn: (slotUid, voiceKey, freqHz, velocity = 0.8, bendRange = 48) => {
        const f = Number(freqHz), v = Number(velocity);
        return call('xenRackMpe', 'noteOn', slotUid | 0, String(voiceKey || ''), Number.isFinite(f) ? f : 0, Number.isFinite(v) ? v : 0.8, (bendRange | 0) || 48);
      },
      bend: (slotUid, voiceKey, freqHz) => {
        const f = Number(freqHz);
        return call('xenRackMpe', 'bend', slotUid | 0, String(voiceKey || ''), Number.isFinite(f) ? f : 0);
      },
      timbre: (slotUid, voiceKey, value01) => {
        const v = Number(value01);
        return call('xenRackMpe', 'timbre', slotUid | 0, String(voiceKey || ''), Number.isFinite(v) ? v : 0.5);
      },
      pressure: (slotUid, voiceKey, value01) => {
        const v = Number(value01);
        return call('xenRackMpe', 'pressure', slotUid | 0, String(voiceKey || ''), Number.isFinite(v) ? v : 0);
      },
      expression: (slotUid, value01) => {
        const v = Number(value01);
        return call('xenRackMpe', 'expression', slotUid | 0, Number.isFinite(v) ? v : 1);
      },
      noteOff: (slotUid, voiceKey) => call('xenRackMpe', 'noteOff', slotUid | 0, String(voiceKey || '')),
      allNotesOff: (slotUid = 0) => call('xenRackMpe', 'allNotesOff', slotUid | 0),
      setBendRange: (slotUid, semitones = 48) => call('xenRackMpe', 'setBendRange', slotUid | 0, (semitones | 0) || 48)
    }),
    routeToNative: () => routeOn,
    setRouteToNative(on_) {
      routeOn = !!on_;
      try { localStorage.setItem(ROUTE_KEY, routeOn ? '1' : '0'); } catch (_) {}
      for (const t of [...allTaps]) applyRoute(t);
      return routeOn;
    },
    onRackChanged: fn => on('rack', fn),
    onWindowState: fn => on('windowState', fn),
    saveFile: (name, data, extraHeaders) => saveFileNative(name, data, extraHeaders),
    openExternal: url => call('xenOpenExternal', String(url || '')),
    /* NATIVE-GRAPH-01: sound engine of the page's AudioContexts. Defaults to 'native' on Linux (lower latency than
       WebKitGTK / Chromium), 'web' elsewhere. Applies on reload (setNativeEngine reloads). */
    nativeEngine: () => {
      const info = window.__xenNativeAudioInfo || {};
      if (info.forceOff) return false;
      if (info.force) return true;
      try {
        const saved = localStorage.getItem('xensonar.desktop.native-engine.v1');
        if (saved === '1') return true;
        if (saved === '0') return false;
      } catch (_) {}
      return !!(info.defaultOn && info.worklets);
    },
    nativeEngineActive: () => !!(window.__xenNativeAudioTransport && window.__xenNativeAudioShim),
    /* the native engine needs AudioWorklets natively (JavaScriptCore: Linux, macOS); elsewhere the web view plays */
    nativeEngineAvailable: () => !!(window.__xenNativeAudioInfo && window.__xenNativeAudioInfo.worklets),
    setNativeEngine(on_) {
      try { localStorage.setItem('xensonar.desktop.native-engine.v1', on_ ? '1' : '0'); } catch (_) {}
      setTimeout(() => location.reload(), 50);
      return !!on_;
    },
    /* rack control (for a web-side rack UI): state, plug-in list / scan, slots */
    rack: Object.freeze({
      state: () => call('xenRackState'),
      plugins: () => call('xenPluginList'),
      scan: (format = 'VST3') => call('xenPluginScan', format),
      add: (kind, pluginId) => call('xenRackAdd', kind, pluginId),
      remove: uid => call('xenRackRemove', uid),
      bypass: (uid, on_) => call('xenRackBypass', uid, !!on_),
      move: (uid, delta) => call('xenRackMove', uid, delta),
      editor: uid => call('xenRackEditor', uid),
      webLatencyMs: ms => call('xenWebLatency', ms)
    }),
    /* Wave Editor offline VST3 / LV2 / AU effect plug-ins (native editor GUI + non-realtime latency-compensated bake) */
    wavePlugin: Object.freeze({
      list: async () => {
        const raw = (await call('xenPluginList')) || [];
        return (Array.isArray(raw) ? raw : [])
          .filter(p => p && !p.instrument && p.id)
          .sort((a, b) => String(a.vendor || '').localeCompare(String(b.vendor || '')) || String(a.name || '').localeCompare(String(b.name || '')));
      },
      openEditor: (stageKey, pluginId, stateB64 = '') => call('xenWavePluginOpen', String(stageKey || ''), String(pluginId || ''), String(stateB64 || '')),
      getState: stageKey => call('xenWavePluginState', String(stageKey || '')),
      close: (stageKey = '*') => call('xenWavePluginClose', String(stageKey || '*')),
      onChanged: fn => on('wavePlugin', fn),
      renderOffline: opts => renderWavePluginNative(opts)
    }),
    /* the web view's own output buffer (Electron Chromium frames or Linux WebKitGTK ms); applies live to Wave Editor and on restart to OS audio */
    webAudio: ms => call('xenWebAudio', ms || 0),
    onWebAudioChanged: fn => on('webAudioChanged', fn),
    /* Lightweight verified delta updater (Electron Linux: 1.5 MB Web Delta or 14 MB Engine Delta, reusing Chromium runtime) */
    update: Object.freeze({
      check: () => window.__xenDesktopRuntime === 'electron'
        ? call('xenUpdateCheck')
        : Promise.resolve({ status: 'error', ok: false, error: 'In-app delta updates are only available in the Electron Linux shell' }),
      apply: () => window.__xenDesktopRuntime === 'electron'
        ? call('xenUpdateApply')
        : Promise.resolve({ ok: false, error: 'In-app delta updates are only available in the Electron Linux shell' }),
      bootOutcome: () => window.__xenUpdateBootOutcome || null,
      onProgress: fn => on('updateProgress', fn),
      onAvailable: fn => on('updateAvailable', fn),
      onApplied: fn => on('updateApplied', fn),
      onRolledBack: fn => on('updateRolledBack', fn)
    }),
    /* Desktop Library Vault: visible ~/XenSonar folder mirroring Auge categories */
    library: Object.freeze({
      info: () => window.__xenDesktopRuntime === 'electron' ? call('xenLibraryInfo') : Promise.resolve(null),
      openFolder: (relPath = '') => window.__xenDesktopRuntime === 'electron' ? call('xenLibraryOpen', String(relPath || '')) : Promise.resolve(false),
      chooseFolder: () => window.__xenDesktopRuntime === 'electron' ? call('xenLibraryChooseDir') : Promise.resolve(null),
      planSync: () => window.__xenDesktopRuntime === 'electron' ? call('xenLibraryPlanSync') : Promise.resolve(null),
      writeItem: (item, payload) => window.__xenDesktopRuntime === 'electron' ? call('xenLibraryWriteItem', item, payload) : Promise.resolve(null),
      writeChunk: (action, payload) => window.__xenDesktopRuntime === 'electron' ? call('xenLibraryWriteChunk', action, payload) : Promise.resolve(null),
      removeItems: (itemKeys) => window.__xenDesktopRuntime === 'electron' ? call('xenLibraryRemoveItems', Array.isArray(itemKeys) ? itemKeys : []) : Promise.resolve(null),
      commitSync: () => window.__xenDesktopRuntime === 'electron' ? call('xenLibraryCommitSync') : Promise.resolve(null)
    }),
    /* DESKTOP-GFX-01 (Linux): web view drawing ("auto" | "gpu" | "cpu"); { available, saved, gpu, renderNode } */
    drawing: mode => call('xenDrawing', mode || ''),
    /* native JUCE audio device buffer size in frames (live switch, no restart; 0 = query) */
    nativeBuffer: (frames = 0) => call('xenNativeBuffer', frames || 0),
    restart: () => call('xenRestart'),
    /* window without system title bar: the page's header carries these (DESKTOP-WIN-01) */
    window: (action, dx = 0, dy = 0) => call('xenWindow', action, dx, dy)
  });

  /* DESKTOP-PREWARM-01: On Desktop (where index.html is already in RAM, and WebKitGTK/JSC direct-evals lazy rooms
     3-5x slower than Chromium V8), gently pre-warm deferred rooms & chunks in topological dependency order during
     idle slices and on room-button hover/focus so switching rooms is instantaneous instead of freezing 0.5-2s.
     Browser builds never load desktop_bridge.js, so browser cold-boot contracts remain 100% untouched. */
  if (!window.__xenDesktopSelfTest) {
    const prewarmQueue = [
      ['chunk', 'forge-hearing-ui'],
      ['room',  'canonical'],
      ['chunk', 'wave-editor-dsp'],
      ['chunk', 'wave-editor-ui'],
      ['room',  'multitrack'],
      ['chunk', 'forge-engines'],
      ['room',  'lab'],
      ['room',  'nodal'],
      ['room',  'psylab'],
      ['room',  'xenpolar'],
      ['chunk', 'wave-spaint'],
      ['chunk', 'forge-fractalia'],
      ['chunk', 'forge-stamps'],
      ['chunk', 'wave-analysis'],
      ['chunk', 'forge-emilia'],
      ['chunk', 'forge-workflow'],
      ['chunk', 'package-station'],
      ['chunk', 'sound-recipe-export'],
    ];
    let prewarmIdx = 0;
    let prewarmScheduled = false;
    let lastUserInputMs = 0;
    const markInput = () => { lastUserInputMs = performance.now(); };
    const markMove = () => {
      const now = performance.now();
      if (now - lastUserInputMs > 120) lastUserInputMs = now;
    };
    document.addEventListener('pointerdown', markInput, { capture: true, passive: true });
    document.addEventListener('keydown', markInput, { capture: true, passive: true });
    document.addEventListener('pointermove', markMove, { capture: true, passive: true });
    document.addEventListener('wheel', markMove, { capture: true, passive: true });
    let inputTrackersAttached = true;
    const detachInputTrackers = () => {
      if (!inputTrackersAttached) return;
      inputTrackersAttached = false;
      document.removeEventListener('pointerdown', markInput, true);
      document.removeEventListener('keydown', markInput, true);
      document.removeEventListener('pointermove', markMove, true);
      document.removeEventListener('wheel', markMove, true);
    };
    const prefetchRooms = ['canonical', 'lab', 'multitrack', 'psylab', 'xenpolar', 'nodal'];
    let hoverPrefetchAttached = true;
    let lastHoverTarget = null;
    const detachHoverPrefetch = () => {
      if (!hoverPrefetchAttached) return;
      hoverPrefetchAttached = false;
      lastHoverTarget = null;
      document.removeEventListener('pointerenter', onHoverPrefetch, true);
      document.removeEventListener('focusin', onHoverPrefetch, true);
    };
    const maybeDetachHoverPrefetch = () => {
      if (!hoverPrefetchAttached) return;
      const loader = window.__XenLazyLoader;
      if (!loader || typeof loader.isLoaded !== 'function') return;
      if (prefetchRooms.every(r => loader.isLoaded('room', r))) detachHoverPrefetch();
    };
    const warmOne = (kind, key) => {
      const loader = window.__XenLazyLoader;
      if (!loader || typeof loader.isLoaded !== 'function') return false;
      if (loader.isLoaded(kind, key)) {
        maybeDetachHoverPrefetch();
        return false;
      }
      try {
        if (kind === 'room') loader.loadRoom(key);
        else if (kind === 'chunk') loader.loadChunk(key);
        maybeDetachHoverPrefetch();
        return true;
      } catch (_) {
        return false;
      }
    };
    const isBootActive = () => !!(window.__XenBoot && (
      (typeof window.__XenBoot.isBooting === 'function' && window.__XenBoot.isBooting())
      || (typeof window.__XenBoot.isHolding === 'function' && window.__XenBoot.isHolding())
    ));
    // Chromium V8 compiles lazy room chunks ~5x faster than WebKitGTK JSC, so Electron can
    // prewarm rooms far earlier right after boot while still yielding instantly to user input/playback.
    const isElectronShell = window.__xenDesktopRuntime === 'electron';
    const prewarmStartDelayMs = isElectronShell ? 350 : 1800;
    const prewarmStepDelayMs = isElectronShell ? 150 : 850;
    const prewarmBusyRetryMs = isElectronShell ? 450 : 1200;
    const prewarmInputCooldownMs = isElectronShell ? 380 : 1400;
    const isPlaybackOrInputBusy = () => {
      if (window.__xenDesktopSelfTest || window.__xenSelfTestReport || document.hidden) return true;
      if (isBootActive()) return true;
      if ((window.__xenNativeAudioPressure || 0) > 0.15) return true;
      if (window.__XenVisualClock && typeof window.__XenVisualClock.isBusy === 'function' && window.__XenVisualClock.isBusy()) return true;
      if (lastUserInputMs > 0 && performance.now() - lastUserInputMs < prewarmInputCooldownMs) return true;
      return false;
    };
    const scheduleNext = (delayMs) => {
      if (prewarmIdx >= prewarmQueue.length) {
        detachInputTrackers();
        maybeDetachHoverPrefetch();
        return;
      }
      if (prewarmScheduled) return;
      prewarmScheduled = true;
      setTimeout(() => {
        prewarmScheduled = false;
        // Skip during automated self-tests, active boot mandala/restoration, playback/playheads, user gestures, or audio load
        if (isPlaybackOrInputBusy()) {
          scheduleNext(prewarmBusyRetryMs);
          return;
        }
        const run = () => {
          if (isPlaybackOrInputBusy()) {
            scheduleNext(prewarmBusyRetryMs);
            return;
          }
          while (prewarmIdx < prewarmQueue.length) {
            const [kind, key] = prewarmQueue[prewarmIdx++];
            if (warmOne(kind, key)) break;
          }
          if (prewarmIdx < prewarmQueue.length) scheduleNext(prewarmStepDelayMs);
          else {
            detachInputTrackers();
            maybeDetachHoverPrefetch();
          }
        };
        if (typeof window.requestIdleCallback === 'function') {
          window.requestIdleCallback(run, { timeout: isElectronShell ? 400 : 800 });
        } else {
          run();
        }
      }, delayMs);
    };
    // Hover / focus prefetch on room switch buttons: warm target room ~150-300ms before click completes
    const roomByLabel = (el) => {
      if (!el || typeof el.closest !== 'function') return null;
      const btn = el.closest('button,[role="tab"],[role="button"]');
      if (!btn) return null;
      const raw = ((btn.getAttribute('data-room') || btn.getAttribute('aria-label') || btn.textContent || '')).toLowerCase();
      if (/melodic|canonical|loop/.test(raw) && !/root\s*follow|material/.test(raw)) return 'canonical';
      if (/psylab|psychedelic/.test(raw)) return 'psylab';
      if (/spectral|forge|\blab\b/.test(raw)) return 'lab';
      if (/multitrack/.test(raw)) return 'multitrack';
      if (/nodal|topology|installation/.test(raw)) return 'nodal';
      if (/variante|xenpolar/.test(raw)) return 'xenpolar';
      return null;
    };
    const onHoverPrefetch = (ev) => {
      if (!ev || ev.buttons) return;
      if (window.__xenSelfTestReport || isBootActive()) return;
      if ((window.__xenNativeAudioPressure || 0) > 0.15) return;
      if (window.__XenVisualClock && typeof window.__XenVisualClock.isBusy === 'function' && window.__XenVisualClock.isBusy()) return;
      const target = ev.target;
      if (!target || (target.nodeType != null && target.nodeType !== 1) || typeof target.closest !== 'function' || target === lastHoverTarget) return;
      lastHoverTarget = target;
      const room = roomByLabel(target);
      if (room) warmOne('room', room);
    };
    document.addEventListener('pointerenter', onHoverPrefetch, true);
    document.addEventListener('focusin', onHoverPrefetch, true);
    maybeDetachHoverPrefetch();
    let prewarmStarted = false;
    const startPrewarmAfterBoot = () => {
      if (prewarmStarted) return;
      prewarmStarted = true;
      const readyPromise = window.__XenBoot && window.__XenBoot.whenReady;
      if (readyPromise && typeof readyPromise.then === 'function') {
        readyPromise.then(() => scheduleNext(prewarmStartDelayMs), () => scheduleNext(prewarmStartDelayMs));
      } else {
        scheduleNext(prewarmStartDelayMs);
      }
    };
    window.addEventListener('load', startPrewarmAfterBoot, { once: true });
    if (document.readyState === 'complete') startPrewarmAfterBoot();
  }

  /* The NATIVE RACK / ROUTE buttons moved into the page's header (desktop menu where the browser shows "Download App",
     DESKTOP-WIN-01): in the corner they covered the instrument. */
})();
