/* XenSonar Desktop — transport between the native audio shim (native_audio_shim.js) and the shell's native engine
   (NativeAudioHost). Injected by the shell after desktop_bridge.js and before the shim; it only installs itself when
   the sound engine "Native" is chosen in the Native menu (localStorage, applies on reload). Without it the shim does
   nothing and every AudioContext stays the web view's own.

   To the shell (JUCE event 'xenNativeAudio', in order):
     {t:'open', s, c, sr}  {t:'post', s, c, j}  {t:'upload', s, c, id, sr, len, ch:[base64 float32]}
     {t:'run', s, c, on}   {t:'close', s, c}
   From the shell (JUCE event 'xenNativeAudio'): [{ctx, type:'clock'|'ended'|'analyser'|'message', ...}] */
(() => {
  'use strict';
  const KEY = 'xensonar.desktop.native-engine.v1';
  const info = window.__xenNativeAudioInfo || { sampleRate: 48000 };
  let on = !!(info.defaultOn && info.worklets);
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === '1') on = true;
    else if (saved === '0') on = false;
  } catch (_) {}
  if (info.force) on = true;
  if (info.forceOff) on = false;
  if (!on || window.__xenNativeAudioTransport) return;

  const session = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const queue = [];
  let hooked = false, timer = 0;
  const backend = () => window.__JUCE__ && window.__JUCE__.backend;

  const b64 = (f32) => {
    const u = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength);
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const fromB64 = (s) => {
    const bin = atob(s), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new Float32Array(u.buffer, 0, u.length >> 2);
  };

  function hook() {
    const b = backend();
    if (!b) return false;
    if (!hooked) {
      hooked = true;
      b.addEventListener('xenNativeAudio', (events) => {
        const shim = window.__xenNativeAudioShim;
        if (!shim || !Array.isArray(events)) return;
        for (const e of events) if ((e.type === 'analyser' || e.type === 'pcm') && typeof e.data === 'string') e.data = fromB64(e.data);
        shim.dispatch(events);
      });
    }
    return true;
  }
  function flush() {
    timer = 0;
    if (!hook()) { timer = setTimeout(flush, 20); return; }
    const b = backend();
    while (queue.length) b.emitEvent('xenNativeAudio', queue.shift());
  }
  function send(msg) {
    msg.s = session;
    if (!queue.length && hook()) { backend().emitEvent('xenNativeAudio', msg); return; }
    queue.push(msg);
    if (!timer) timer = setTimeout(flush, 0);
  }

  window.__xenNativeAudioTransport = {
    session,
    stamps: true, // batches carry the page's clock (lateness compensation)
    open(cid, o) {
      const sr = o.sampleRate || info.sampleRate || 48000;
      send({ t: 'open', c: cid, sr });
      return { sampleRate: sr, baseLatency: 128 / sr, outputLatency: info.outputLatency || 0, channels: 2, worklets: !!info.worklets };
    },
    // non-ASCII only occurs inside JSON strings; \uXXXX keeps it intact through the web view's ASCII message path
    post(cid, text) {
      const j = /[^\x00-\x7f]/.test(text)
        ? text.replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
        : text;
      send({ t: 'post', c: cid, j });
    },
    upload(cid, id, sr, len, chans) {
      const totalFloats = len * chans.length;
      const token = window.__xenDesktopToken || '';
      // Large audio buffers (songs, Wave Editor clips, stems) bypass Base64 JSON IPC via raw planar Float32 POST.
      if (totalFloats > 65536 && token && typeof XMLHttpRequest === 'function' && !queue.length) {
        try {
          const packed = new Float32Array(totalFloats);
          for (let i = 0; i < chans.length; i++) packed.set(chans[i], i * len);
          const xhr = new XMLHttpRequest();
          const url = '/__xen_buffer?s=' + encodeURIComponent(session)
            + '&c=' + encodeURIComponent(String(cid))
            + '&id=' + encodeURIComponent(String(id))
            + '&sr=' + encodeURIComponent(String(sr))
            + '&len=' + encodeURIComponent(String(len))
            + '&ch=' + encodeURIComponent(String(chans.length));
          xhr.open('POST', url, false);
          xhr.setRequestHeader('X-Xen-Token', token);
          xhr.setRequestHeader('Content-Type', 'application/octet-stream');
          xhr.send(packed.buffer);
          if (xhr.status === 200) return;
        } catch (_) {}
      }
      send({ t: 'upload', c: cid, id, sr, len, ch: chans.map(b64) });
    },
    uploadBlob(cid, bid, u8) {
      const token = window.__xenDesktopToken || '';
      if (!token || typeof XMLHttpRequest !== 'function' || queue.length) return false;
      try {
        const body = (u8.byteOffset === 0 && u8.byteLength === u8.buffer.byteLength)
          ? u8.buffer : u8.slice().buffer;
        const xhr = new XMLHttpRequest();
        const url = '/__xen_blob?s=' + encodeURIComponent(session)
          + '&c=' + encodeURIComponent(String(cid))
          + '&bid=' + encodeURIComponent(String(bid));
        xhr.open('POST', url, false);
        xhr.setRequestHeader('X-Xen-Token', token);
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        xhr.send(body);
        return xhr.status === 200;
      } catch (_) {
        return false;
      }
    },
    uploadBlobAsync(cid, bid, u8) {
      const token = window.__xenDesktopToken || '';
      if (!token || typeof fetch !== 'function') return Promise.resolve(false);
      try {
        const body = (u8.byteOffset === 0 && u8.byteLength === u8.buffer.byteLength)
          ? u8.buffer : u8.slice().buffer;
        const url = '/__xen_blob?s=' + encodeURIComponent(session)
          + '&c=' + encodeURIComponent(String(cid))
          + '&bid=' + encodeURIComponent(String(bid));
        return fetch(url, {
          method: 'POST',
          headers: { 'X-Xen-Token': token, 'Content-Type': 'application/octet-stream' },
          body,
        }).then((r) => !!(r && r.status === 200)).catch(() => false);
      } catch (_) {
        return Promise.resolve(false);
      }
    },
    resume(cid) { send({ t: 'run', c: cid, on: true }); },
    suspend(cid) { send({ t: 'run', c: cid, on: false }); },
    close(cid) { send({ t: 'close', c: cid }); },
  };
})();
