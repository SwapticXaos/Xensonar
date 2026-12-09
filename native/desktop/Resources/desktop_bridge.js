/* XenSonar Desktop bridge — injected by the native shell at document start; never part of the web build.
   window.__XenDesktop: info / rack / audio settings / MIDI to the native rack, and the optional route of the web
   instrument's audio into the native rack (master inserts, device of choice).
   navigator.requestMIDIAccess is provided by the native MIDI devices in every WebView (see the MIDI section), so the
   hardware-keyboard features keep working. */
(() => {
  'use strict';
  if (window.__XenDesktop) return;
  /* Dark form controls: the page is dark, but the web view draws <select> lists, scroll bars and pickers in the
     system's light style unless told otherwise. Shell only; the browser version is unchanged. */
  const darkControls = () => {
    if (document.getElementById('xen-desktop-dark-controls')) return;
    const st = document.createElement('style'); st.id = 'xen-desktop-dark-controls';
    // the header is the window's drag zone (open hand); its controls keep the pointer
    st.textContent = ':root{color-scheme:dark} select option,select optgroup{background-color:#0b0f14;color:#e5e7eb}'
      + ' [data-xen-drag-zone] :is(button,a,select,input,label,[role=button]){cursor:pointer}';
    (document.head || document.documentElement).appendChild(st);
  };
  if (document.documentElement) darkControls(); else document.addEventListener('readystatechange', darkControls, { once: true });
  document.addEventListener('DOMContentLoaded', darkControls, { once: true });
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
      return post.call(this, typeof message === 'string' ? message.replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) : message);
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
    b.addEventListener('xenRack', p => { for (const fn of listeners.get('rack') || []) fn(p); });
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

  /* ---------- audio route: web instrument ► native rack ---------- */
  /* Default: DIRECT everywhere (DESKTOP-LAT-02). Measured end to end on Linux, note to sound server: the route 89 ms,
     DIRECT 92 ms with WebKitGTK's stock GStreamer sink, DIRECT 42 ms with the shell's low-latency sink (Chromium on the
     same machine: 40 ms). The route is for playing the web instrument through native plug-ins / another device; it
     adds the rack's cushion. A choice once made is kept (key v2: the Linux default of 0.1.1 is not carried over). */
  const ROUTE_KEY = 'xensonar.desktop.route-to-native.v2';
  let routeOn = (() => { try { return localStorage.getItem(ROUTE_KEY) === '1'; } catch (_) { return false; } })();
  const taps = new WeakMap(), allTaps = new Set();
  const nativeConnect = AudioNode.prototype.connect, nativeDisconnect = AudioNode.prototype.disconnect;
  const TAP_SRC = `class XenDesktopTap extends AudioWorkletProcessor{constructor(){super();this.n=256;this.buf=new Float32Array(this.n*2);this.i=0;this.on=false;
    this.port.onmessage=e=>{this.on=!!e.data.on;if(!this.on)this.i=0}}
    process(inputs,outputs){const x=inputs[0];if(this.on&&x&&x.length){const L=x[0],R=x[1]||x[0];for(let k=0;k<L.length;k++){this.buf[this.i++]=L[k];this.buf[this.i++]=R[k];
      if(this.i>=this.buf.length){this.port.postMessage(this.buf,[this.buf.buffer]);this.buf=new Float32Array(this.n*2);this.i=0}}}return true}}
    registerProcessor('xen-desktop-tap',XenDesktopTap);`;
  const tapUrl = URL.createObjectURL(new Blob([TAP_SRC], { type: 'text/javascript' }));
  let streamSeq = 0;
  const b64 = f32 => { const u = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  function tapFor(ctx) {
    let t = taps.get(ctx);
    if (t) return t;
    const input = ctx.createGain(), pass = ctx.createGain();
    nativeConnect.call(input, pass); nativeConnect.call(pass, ctx.destination);
    t = { ctx, input, pass, node: null, id: 'ctx' + (++streamSeq) };
    taps.set(ctx, t); allTaps.add(t);
    ctx.audioWorklet.addModule(tapUrl).then(() => {
      const node = new AudioWorkletNode(ctx, 'xen-desktop-tap', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' });
      node.port.onmessage = e => { const b = backend(); if (b && routeOn) b.emitEvent('xenPcm', { id: t.id, sr: ctx.sampleRate, data: b64(e.data) }); };
      nativeConnect.call(input, node);
      t.node = node;
      applyRoute(t);
    }).catch(err => console.warn('[xensonar-desktop] tap unavailable', err));
    return t;
  }
  function applyRoute(t) {
    const live = routeOn && !!t.node;
    const g = t.pass.gain, now = t.ctx.currentTime;   // a short ramp: switching does not click
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(live ? 0 : 1, now + 0.02);
    if (t.node) t.node.port.postMessage({ on: live });
  }
  // Only realtime contexts are tapped: an OfflineAudioContext renders a file and must reach its own destination.
  const tappable = (dest, ctx) => dest && typeof AudioDestinationNode !== 'undefined' && dest instanceof AudioDestinationNode
    && dest.context === ctx && !(typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext);
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (tappable(dest, this.context)) { nativeConnect.call(this, tapFor(this.context).input, ...rest); return dest; }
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
      open() { return Promise.resolve(this); } close() { return Promise.resolve(this); }
    }
    class Input extends Port {}
    class Output extends Port { send(data) { call('xenMidiSend', this.id, Array.from(data)); } clear() {} }
    navigator.requestMIDIAccess = async function () {
      const list = (await call('xenMidiPorts')) || { inputs: [], outputs: [] };
      const inputs = new Map(list.inputs.map(p => [p.id, new Input(p, 'input')]));
      const outputs = new Map(list.outputs.map(p => [p.id, new Output(p, 'output')]));
      on('midi', m => { const port = inputs.get(m.id); if (!port) return; const ev = new Event('midimessage'); ev.data = new Uint8Array(m.data); ev.timeStamp = performance.now();
        if (typeof port.onmidimessage === 'function') port.onmidimessage(ev); port.dispatchEvent(ev); });
      const access = new EventTarget(); Object.assign(access, { inputs, outputs, sysexEnabled: true, onstatechange: null });
      return access;
    };
  }

  window.__XenDesktop = Object.freeze({
    isDesktop: true,
    info: () => call('xenDesktopInfo'),
    openRack: () => call('xenOpenRack'),
    audioSettings: () => call('xenAudioSettings'),
    scanPlugins: () => call('xenScanPlugins'),
    /* MIDI into the native rack's instrument slots: type noteOn / noteOff / pitchBend / cc / allNotesOff */
    midi: (type, channel, a = 0, b = 0) => call('xenRackMidi', type, channel, a, b),
    routeToNative: () => routeOn,
    setRouteToNative(on_) {
      routeOn = !!on_;
      try { localStorage.setItem(ROUTE_KEY, routeOn ? '1' : '0'); } catch (_) {}
      for (const t of allTaps) applyRoute(t);
      return routeOn;
    },
    onRackChanged: fn => on('rack', fn),
    /* NATIVE-GRAPH-01: sound engine of the page's AudioContexts. 'web' (the web view, default) or 'native' (the
       shell's native engine, lower latency, plays through the rack). Applies on reload (setNativeEngine reloads). */
    nativeEngine: () => { try { return localStorage.getItem('xensonar.desktop.native-engine.v1') === '1'; } catch (_) { return false; } },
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
    /* the web view's own output buffer (Linux low-latency sink): { available, bufferMs, savedMs, steps }; a new value
       applies after restart() */
    webAudio: ms => call('xenWebAudio', ms || 0),
    /* DESKTOP-GFX-01 (Linux): web view drawing ("auto" | "gpu" | "cpu"); { available, saved, gpu, renderNode } */
    drawing: mode => call('xenDrawing', mode || ''),
    restart: () => call('xenRestart'),
    /* window without system title bar: the page's header carries these (DESKTOP-WIN-01) */
    window: (action, dx = 0, dy = 0) => call('xenWindow', action, dx, dy)
  });

  /* The NATIVE RACK / ROUTE buttons moved into the page's header (desktop menu where the browser shows "Download App",
     DESKTOP-WIN-01): in the corner they covered the instrument. */
})();
