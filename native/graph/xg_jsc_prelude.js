/* AudioWorkletGlobalScope for the native engine (JavaScriptCore). Evaluated once per context before any module.
   Native hooks: __xenState (Float64Array [currentFrame, sampleRate], written before each quantum), __xenPost(id, text)
   and __xenLog(level, text); both are removed from the global object here. */
(function (g) {
  'use strict';
  const state = g.__xenState, post = g.__xenPost, log = g.__xenLog;
  const nativeUnb64 = typeof g.__xenUnb64 === 'function' ? g.__xenUnb64 : null;
  const nativeB64 = typeof g.__xenB64 === 'function' ? g.__xenB64 : null;
  const nativeTakeBlob = typeof g.__xenTakeBlob === 'function' ? g.__xenTakeBlob : null;
  delete g.__xenState; delete g.__xenPost; delete g.__xenLog; delete g.__xenUnb64; delete g.__xenB64; delete g.__xenTakeBlob;
  Object.defineProperty(g, 'currentFrame', { get: () => state[0], configurable: true });
  Object.defineProperty(g, 'currentTime', { get: () => state[0] / state[1], configurable: true });
  Object.defineProperty(g, 'sampleRate', { value: state[1], configurable: true });
  g.globalThis = g;

  // ---- messages: JSON with tagged binary data (same format as native_audio_shim.js)
  const TAG = '\u0001t';
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const D = new Uint8Array(128);
  for (let i = 0; i < 64; i++) D[A.charCodeAt(i)] = i;
  function b64(u8) {
    if (nativeB64) return nativeB64(u8);
    const parts = [];
    let s = '', i = 0;
    const n = u8.length;
    for (; i + 2 < n; i += 3) {
      const v = (u8[i] << 16) | (u8[i + 1] << 8) | u8[i + 2];
      s += A[v >> 18] + A[(v >> 12) & 63] + A[(v >> 6) & 63] + A[v & 63];
      if (s.length > 16384) { parts.push(s); s = ''; }
    }
    if (i < n) {
      const two = i + 1 < n, v = (u8[i] << 16) | ((two ? u8[i + 1] : 0) << 8);
      s += A[v >> 18] + A[(v >> 12) & 63] + (two ? A[(v >> 6) & 63] : '=') + '=';
    }
    parts.push(s);
    return parts.join('');
  }
  function unb64(s) {
    if (nativeUnb64) return nativeUnb64(s);
    let n = s.length;
    while (n > 0 && s.charCodeAt(n - 1) === 61) n--;
    const out = new Uint8Array((n * 3) >> 2);
    let o = 0, i = 0;
    for (; i + 4 <= n; i += 4) {
      const v = (D[s.charCodeAt(i)] << 18) | (D[s.charCodeAt(i + 1)] << 12) | (D[s.charCodeAt(i + 2)] << 6) | D[s.charCodeAt(i + 3)];
      out[o++] = v >> 16; out[o++] = (v >> 8) & 255; out[o++] = v & 255;
    }
    const r = n - i;
    if (r >= 2) {
      const v = (D[s.charCodeAt(i)] << 18) | (D[s.charCodeAt(i + 1)] << 12) | (r > 2 ? D[s.charCodeAt(i + 2)] << 6 : 0);
      out[o++] = v >> 16;
      if (r > 2) out[o++] = (v >> 8) & 255;
    }
    return out;
  }
  function getBytes(v) {
    return (v.ref != null && nativeTakeBlob) ? nativeTakeBlob(v.ref) : unb64(v.b);
  }
  const wasmBytes = new WeakMap();
  function enc(v) {
    if (v === undefined) return { [TAG]: 'undefined' };
    if (v === null || typeof v !== 'object') {
      if (typeof v === 'number' && !Number.isFinite(v)) return { [TAG]: 'number', v: String(v) };
      return typeof v === 'bigint' ? Number(v) : typeof v === 'function' ? null : v;
    }
    if (ArrayBuffer.isView(v)) return { [TAG]: v.constructor.name, b: b64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
    if (v instanceof ArrayBuffer || (typeof SharedArrayBuffer !== 'undefined' && v instanceof SharedArrayBuffer)) return { [TAG]: 'ArrayBuffer', b: b64(new Uint8Array(v)) };
    if (typeof WebAssembly !== 'undefined' && v instanceof WebAssembly.Module) {
      const bytes = wasmBytes.get(v);
      return bytes ? { [TAG]: 'WebAssembly.Module', b: b64(bytes) } : null;
    }
    if (Array.isArray(v)) return v.map(enc);
    if (v instanceof Map) return { [TAG]: 'Map', e: [...v].map(([k, x]) => [enc(k), enc(x)]) };
    if (v instanceof Set) return { [TAG]: 'Set', e: [...v].map(enc) };
    if (v instanceof Date) return { [TAG]: 'Date', v: v.getTime() };
    const o = {};
    for (const k of Object.keys(v)) o[k] = enc(v[k]);
    return o;
  }
  function dec(v) {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(dec);
    const t = v[TAG];
    if (t !== undefined) {
      if (t === 'undefined') return undefined;
      if (t === 'number') return Number(v.v);
      if (t === 'ArrayBuffer') return getBytes(v).buffer;
      if (t === 'WebAssembly.Module') { const bytes = getBytes(v), m = new WebAssembly.Module(bytes); wasmBytes.set(m, bytes); return m; }
      if (t === 'Map') return new Map(v.e.map(([k, x]) => [dec(k), dec(x)]));
      if (t === 'Set') return new Set(v.e.map(dec));
      if (t === 'Date') return new Date(v.v);
      const C = g[t];
      const u = getBytes(v);
      return C === DataView ? new DataView(u.buffer) : typeof C === 'function' ? new C(u.buffer) : u;
    }
    const o = {};
    for (const k of Object.keys(v)) o[k] = dec(v[k]);
    return o;
  }

  // ---- WebAssembly: compile synchronously (the audio thread has no run loop for JSC's asynchronous compilation)
  if (typeof WebAssembly !== 'undefined') {
    const W = WebAssembly, Module = W.Module, Instance = W.Instance;
    const bytesOf = (b) => ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength).slice() : new Uint8Array(b).slice();
    const compile = (b) => { const bytes = bytesOf(b), m = new Module(bytes); wasmBytes.set(m, bytes); return m; };
    W.compile = (b) => { try { return Promise.resolve(compile(b)); } catch (e) { return Promise.reject(e); } };
    W.instantiate = (b, imports) => {
      try {
        if (b instanceof Module) return Promise.resolve(new Instance(b, imports));
        const module = compile(b);
        return Promise.resolve({ module, instance: new Instance(module, imports) });
      } catch (e) { return Promise.reject(e); }
    };
  }

  // ---- ports, processors
  class MessagePort {
    constructor(id) { this._id = id; this._l = []; this._closed = false; this.onmessage = null; this.onmessageerror = null; }
    postMessage(data) { if (!this._closed) post(this._id, JSON.stringify(enc(data))); }
    addEventListener(type, fn) { if (type === 'message' && fn && !this._l.includes(fn)) this._l.push(fn); }
    removeEventListener(type, fn) { const i = this._l.indexOf(fn); if (i >= 0) this._l.splice(i, 1); }
    dispatchEvent() { return true; }
    start() {}
    close() { this._closed = true; }
    _deliver(data) {
      if (this._closed) return;
      const ev = { type: 'message', data, target: this, currentTarget: this, ports: [], origin: '', lastEventId: '' };
      if (typeof this.onmessage === 'function') this.onmessage.call(this, ev);
      if (this._l.length) for (const fn of this._l.slice()) typeof fn === 'function' ? fn.call(this, ev) : fn.handleEvent(ev);
    }
  }
  let nextPort = null;
  class AudioWorkletProcessor {
    constructor() { this.port = nextPort || new MessagePort(0); }
  }
  const registry = new Map();
  g.AudioWorkletProcessor = AudioWorkletProcessor;
  g.MessagePort = MessagePort;
  g.registerProcessor = function registerProcessor(name, cls) {
    if (typeof name !== 'string' || !name) throw new TypeError('registerProcessor: the name must be a non-empty string');
    if (typeof cls !== 'function') throw new TypeError('registerProcessor: the processor must be a class');
    if (registry.has(name)) throw new Error('registerProcessor: "' + name + '" is already registered');
    registry.set(name, cls);
  };
  g.__xenConstruct = function (id, name, optionsText) {
    const cls = registry.get(name);
    if (!cls) throw new Error('AudioWorkletNode: no processor registered as "' + name + '"');
    nextPort = new MessagePort(id);
    try {
      const p = new cls(dec(JSON.parse(optionsText)));
      if (!p.port) p.port = nextPort;
      return p;
    } finally { nextPort = null; }
  };
  g.__xenMessage = function (p, text) {
    const raw = JSON.parse(text);
    p.port._deliver(text.indexOf('\\u0001t') === -1 && text.indexOf(TAG) === -1 ? raw : dec(raw));
  };

  const fmt = (args) => args.map((a) => {
    if (typeof a === 'string') return a;
    if (a instanceof Error) return String(a.stack || a);
    try { return JSON.stringify(a); } catch (_) { return String(a); }
  }).join(' ');
  g.console = {
    log: (...a) => log(0, fmt(a)), info: (...a) => log(0, fmt(a)), debug: () => {}, trace: () => {},
    warn: (...a) => log(1, fmt(a)), error: (...a) => log(2, fmt(a)), assert: (c, ...a) => { if (!c) log(2, 'Assertion failed: ' + fmt(a)); },
  };
})(globalThis);
