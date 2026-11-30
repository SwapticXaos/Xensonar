/* WAVE-3: Canonical DSP & Worker primitives shared across Live Room, Spectral Forge,
 * Wave Editor, Fractalia, Nodal Sound Design, Emilia, and offline Workers.
 * Loaded eagerly before js-010-main-bundle and also importable in Node tests. */
(function __xenInstallDspPrimitives(root){
  'use strict';
  const TAU = Math.PI * 2;

  function __xenCreateFFT(){
    const plans = new Map();
    const hanns = new Map();
    function plan(n){
      if (!Number.isInteger(n) || n < 2 || (n & (n - 1)) !== 0)
        throw new Error('FFT requires a power of two.');
      let p = plans.get(n);
      if (p) return p;
      const bits = Math.round(Math.log2(n));
      const rev = new Uint32Array(n);
      const cos = new Float64Array(n >> 1);
      const sin = new Float64Array(n >> 1);
      for (let i = 0; i < n; i++){
        let r = 0, x = i;
        for (let b = 0; b < bits; b++){ r = (r << 1) | (x & 1); x >>= 1; }
        rev[i] = r;
      }
      for (let i = 0; i < (n >> 1); i++){
        const a = TAU * i / n;
        cos[i] = Math.cos(a);
        sin[i] = Math.sin(a);
      }
      p = { n, rev, cos, sin };
      plans.set(n, p);
      return p;
    }
    function fft(re, im, inverse = false, normalize = true){
      const n = re.length;
      if (n !== im.length || n < 2 || (n & (n - 1)) !== 0)
        throw new Error('FFT requires a power of two.');
      const { rev, cos, sin } = plan(n);
      for (let i = 0; i < n; i++){
        const j = rev[i];
        if (j > i){
          let t = re[i]; re[i] = re[j]; re[j] = t;
          t = im[i]; im[i] = im[j]; im[j] = t;
        }
      }
      for (let size = 2; size <= n; size <<= 1){
        const half = size >> 1, step = n / size;
        for (let s = 0; s < n; s += size){
          for (let j = 0, t = 0; j < half; j++, t += step){
            const wr = cos[t], wi = inverse ? sin[t] : -sin[t];
            const a = s + j, b = a + half;
            const tr = re[b] * wr - im[b] * wi;
            const ti = re[b] * wi + im[b] * wr;
            re[b] = re[a] - tr; im[b] = im[a] - ti;
            re[a] += tr; im[a] += ti;
          }
        }
      }
      if (inverse && normalize){
        const inv = 1 / n;
        for (let i = 0; i < n; i++){ re[i] *= inv; im[i] *= inv; }
      }
    }
    function nextPowerOfTwo(value){
      let n = 1;
      while (n < value) n <<= 1;
      return n;
    }
    function fftMag(input){
      const n = input.length;
      const re = new Float64Array(n);
      const im = new Float64Array(n);
      re.set(input);
      fft(re, im, false);
      const half = n >> 1;
      const mag = new Float64Array(half);
      for (let k = 0; k < half; k++) mag[k] = Math.hypot(re[k], im[k]);
      return mag;
    }
    function fftMagnitudesReal(input){
      const n = nextPowerOfTwo(Math.max(2, input.length));
      const re = new Float32Array(n);
      const im = new Float32Array(n);
      re.set(input);
      fft(re, im, false);
      const mags = new Float32Array((n >> 1) + 1);
      const inv = 1 / n;
      for (let i = 0; i < mags.length; i++){
        mags[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i]) * inv;
      }
      return mags;
    }
    function hann(n, periodic = false){
      const key = periodic ? -n : n;
      let w = hanns.get(key);
      if (!w){
        w = new Float64Array(n);
        if (periodic){
          for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(TAU * (i + 0.5) / n);
        } else {
          const d = Math.max(1, n - 1);
          for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(TAU * i / d);
        }
        hanns.set(key, w);
      }
      return w;
    }
    return Object.freeze({ plan, fft, nextPowerOfTwo, fftMag, fftMagnitudesReal, hann });
  }

  let cachedWorkerSource = null;
  const fftApi = __xenCreateFFT();
  const __XenFFT = Object.freeze({
    plan: fftApi.plan,
    fft: fftApi.fft,
    nextPowerOfTwo: fftApi.nextPowerOfTwo,
    fftMag: fftApi.fftMag,
    fftMagnitudesReal: fftApi.fftMagnitudesReal,
    hann: fftApi.hann,
    workerSource(){
      if (!cachedWorkerSource){
        cachedWorkerSource = 'const __XenFFT=(()=>{const TAU=Math.PI*2;return (' + __xenCreateFFT.toString() + ')();})();if(typeof globalThis!=="undefined")globalThis.__XenFFT=__XenFFT;';
      }
      return cachedWorkerSource;
    }
  });

  function writeAscii(view, offset, str){
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  }
  function writeHeader(view, { sampleRate, channels, dataBytes, format = 1, bitsPerSample = 16, factFrames = null, riffSize = null }){
    const hasFact = factFrames !== null && factFrames !== undefined;
    const headerBytes = hasFact ? 56 : 44;
    const chunkSize = riffSize !== null && riffSize !== undefined ? riffSize : (headerBytes - 8 + dataBytes);
    if (!Number.isSafeInteger(dataBytes) || dataBytes < 0 || chunkSize > 0xffffffff)
      throw new Error('WAV segment exceeds RIFF 4 GiB limit.');
    const blockAlign = channels * (bitsPerSample >> 3);
    writeAscii(view, 0, 'RIFF');
    view.setUint32(4, chunkSize, true);
    writeAscii(view, 8, 'WAVE');
    writeAscii(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, format, true);
    view.setUint16(22, channels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    if (hasFact){
      writeAscii(view, 36, 'fact');
      view.setUint32(40, 4, true);
      view.setUint32(44, factFrames >>> 0, true);
    }
    const dataAt = hasFact ? 48 : 36;
    writeAscii(view, dataAt, 'data');
    view.setUint32(dataAt + 4, dataBytes, true);
    return view;
  }
  function float32StereoHeader(frames, sampleRate){
    const bytes = frames * 8;
    if (!Number.isSafeInteger(frames) || frames < 1 || bytes > 0xffffffff - 36)
      throw new Error('WAV segment exceeds RIFF 4 GiB limit.');
    const header = new ArrayBuffer(44);
    writeHeader(new DataView(header), { sampleRate, channels: 2, dataBytes: bytes, format: 3, bitsPerSample: 32 });
    return header;
  }
  function encodePcm16(channels, sampleRate){
    const list = Array.isArray(channels) ? channels : [channels];
    const chCount = Math.max(1, list.length);
    let frames = list[0]?.length || 0;
    for (let c = 1; c < list.length; c++) frames = Math.min(frames, list[c]?.length || 0);
    const dataBytes = frames * chCount * 2;
    const buffer = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buffer);
    writeHeader(view, { sampleRate, channels: chCount, dataBytes, format: 1, bitsPerSample: 16 });
    let offset = 44;
    for (let i = 0; i < frames; i++){
      for (let c = 0; c < chCount; c++){
        const raw = list[c]?.[i] ?? 0;
        const clamped = Number.isFinite(raw) ? Math.max(-1, Math.min(1, raw)) : 0;
        view.setInt16(offset, Math.round(clamped < 0 ? clamped * 32768 : clamped * 32767), true);
        offset += 2;
      }
    }
    return buffer;
  }
  function encodePcm16Blob(channels, sampleRate){
    return new Blob([encodePcm16(channels, sampleRate)], { type: 'audio/wav' });
  }
  const __XenWav = Object.freeze({ writeHeader, float32StereoHeader, encodePcm16, encodePcm16Blob });

  const trackedUrls = new Set();
  if (typeof root.addEventListener === 'function'){
    root.addEventListener('pagehide', () => {
      for (const u of trackedUrls){ try { URL.revokeObjectURL(u); } catch {} }
      trackedUrls.clear();
    });
  }
  function trackUrl(url){
    if (typeof url === 'string' && url) trackedUrls.add(url);
    return url;
  }
  function revokeUrl(url){
    if (!url) return;
    trackedUrls.delete(url);
    try { URL.revokeObjectURL(url); } catch {}
  }
  function spawnWorker(code, options){
    if (typeof Worker !== 'function' || typeof Blob !== 'function' || typeof URL?.createObjectURL !== 'function')
      throw new Error('Web Worker unavailable');
    const url = trackUrl(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    let worker;
    try {
      worker = options ? new Worker(url, options) : new Worker(url);
    } catch (error){
      revokeUrl(url);
      throw error;
    }
    let disposed = false;
    const revoke = () => revokeUrl(url);
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      try { worker.terminate(); } catch {}
      revoke();
    };
    return { worker, url, revoke, dispose };
  }
  function spawnNodalKernel(entryFn, deps, options){
    const args = (Array.isArray(deps) ? deps : [deps]).map(fn => fn.toString()).join(',');
    const code = '(' + entryFn.toString() + ')(' + args + ');';
    return spawnWorker(code, options);
  }
  const __XenWorker = Object.freeze({ spawn: spawnWorker, spawnNodalKernel, trackUrl, revokeUrl });

  const curveCache = new Map();
  const MAX_CURVES = 96;
  function tanhCurve(drive = 1, length = 1024, normalized = false){
    const d = Number.isFinite(drive) ? drive : 1;
    const n = Math.max(2, Math.round(length) || 1024);
    const key = (normalized ? 'n:' : 'r:') + n + ':' + Math.round(d * 10000);
    let curve = curveCache.get(key);
    if (curve){
      curveCache.delete(key);
      curveCache.set(key, curve);
      return curve;
    }
    curve = new Float32Array(n);
    const denom = normalized ? (Math.tanh(d) || 1) : 1;
    const span = n - 1;
    for (let i = 0; i < n; i++){
      const x = (i / span) * 2 - 1;
      curve[i] = Math.tanh(x * d) / denom;
    }
    if (curveCache.size >= MAX_CURVES){
      const oldest = curveCache.keys().next().value;
      if (oldest !== undefined) curveCache.delete(oldest);
    }
    curveCache.set(key, curve);
    return curve;
  }
  const __XenCurves = Object.freeze({ tanh: tanhCurve });

  /* WAVE-5: Canonical IndexedDB opener ensuring uniform onblocked + onversionchange
     handling across all stores so multi-tab schema upgrades never deadlock Promises. */
  function openIdb(name, version, options = {}){
    const {
      idb = typeof indexedDB !== 'undefined' ? indexedDB : null,
      onUpgrade = null,
      onVersionChange = null,
      unavailableMessage = 'IndexedDB unavailable.',
      openErrorMessage = 'Failed to open IndexedDB.',
      blockedMessage = 'IndexedDB upgrade blocked by another tab.',
      timeoutMs = 0
    } = options || {};
    return new Promise((resolve, reject) => {
      if (!idb || typeof idb.open !== 'function'){
        reject(new Error(unavailableMessage));
        return;
      }
      let settled = false, timer = null, req = null;
      const done = (err, db) => {
        if (settled) return;
        settled = true;
        if (timer !== null){ clearTimeout(timer); timer = null; }
        if (err) reject(err);
        else resolve(db);
      };
      if (Number.isFinite(timeoutMs) && timeoutMs > 0){
        timer = setTimeout(() => done(new Error(openErrorMessage)), timeoutMs);
      }
      try {
        req = version === undefined || version === null ? idb.open(name) : idb.open(name, version);
      } catch (error){
        done(error);
        return;
      }
      if (typeof onUpgrade === 'function'){
        req.onupgradeneeded = event => {
          try { onUpgrade(req.result, event); }
          catch (error){ done(error); }
        };
      }
      req.onblocked = () => done(new Error(blockedMessage));
      req.onerror = () => done(req.error || new Error(openErrorMessage));
      req.onsuccess = () => {
        const db = req.result;
        if (settled){ try { db.close(); } catch {} return; }
        db.onversionchange = () => {
          try { db.close(); } catch {}
          if (typeof onVersionChange === 'function'){
            try { onVersionChange(db); } catch {}
          }
        };
        done(null, db);
      };
    });
  }
  const __XenIDB = Object.freeze({ open: openIdb });

  if (typeof globalThis !== 'undefined'){
    globalThis.__XenFFT = __XenFFT;
    globalThis.__XenWav = __XenWav;
    globalThis.__XenWorker = __XenWorker;
    globalThis.__XenCurves = __XenCurves;
    globalThis.__XenIDB = __XenIDB;
  } else {
    root.__XenFFT = __XenFFT;
    root.__XenWav = __XenWav;
    root.__XenWorker = __XenWorker;
    root.__XenCurves = __XenCurves;
    root.__XenIDB = __XenIDB;
  }
  if (typeof module !== 'undefined' && module.exports){
    module.exports = { __XenFFT, __XenWav, __XenWorker, __XenCurves, __XenIDB };
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
