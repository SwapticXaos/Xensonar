/* A06: Standalone XSPC v1 Spectrogram WASM-Worker Pilot (__XenSpectralWasmPilot).
 * Reuses the exact XSPC v1 binary protocol & mathematical kernel from native/graph/xg_spectrogram.cpp,
 * accelerates FFT computation via the embedded wasm32 FFT kernel in __XenFFT when available,
 * and falls back cleanly to the JS FFT when WebAssembly is absent, blocked, or offline.
 * Reversible opt-in pilot: never alters the default spectrogram pipeline unless explicitly enabled. */
(function __xenInstallSpectralWasmPilot(root){
  'use strict';

  const XSPC_HEADER_BYTES = 64;
  const MIN_HZ = 30.0;

  function nowMs(){
    return (typeof performance !== 'undefined' && typeof performance.now === 'function')
      ? performance.now()
      : Date.now();
  }

  function isPowerOfTwo(/** @type {number} */ n){
    return Number.isInteger(n) && n > 0 && (n & (n - 1)) === 0;
  }

  function parseXspcV1(buffer){
    const ab = buffer instanceof ArrayBuffer
      ? buffer
      : (ArrayBuffer.isView(buffer)
          ? buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
          : null);
    if (!ab || ab.byteLength < XSPC_HEADER_BYTES){
      return { ok: false, error: 'spectrogram payload too small' };
    }
    const u8 = new Uint8Array(ab);
    if (u8[0] !== 0x58 || u8[1] !== 0x53 || u8[2] !== 0x50 || u8[3] !== 0x43){
      return { ok: false, error: 'bad spectrogram magic' };
    }
    const dv = new DataView(ab);
    const version = dv.getUint32(4, true);
    if (version !== 1){
      return { ok: false, error: 'unsupported spectrogram version' };
    }
    const flags = dv.getUint32(8, true);
    const channels = dv.getUint32(12, true);
    const fftSize = dv.getUint32(16, true);
    const sampleRate = dv.getFloat64(20, true);
    const pcmOffset = dv.getInt32(28, true);
    const pcmLen = dv.getInt32(32, true);
    const start = dv.getInt32(36, true);
    const span = dv.getInt32(40, true);
    const width = dv.getUint32(44, true);
    const height = dv.getUint32(48, true);
    const laneH = dv.getUint32(52, true);
    let vlo = dv.getFloat32(56, true);
    let vhi = dv.getFloat32(60, true);

    if (channels < 1 || channels > 2) return { ok: false, error: 'invalid channel count' };
    if (fftSize < 1024 || fftSize > 8192 || !isPowerOfTwo(fftSize)) return { ok: false, error: 'invalid fftSize' };
    if (!Number.isFinite(sampleRate) || sampleRate < 8000 || sampleRate > 384000) return { ok: false, error: 'invalid sampleRate' };
    if (width < 1 || width > 8192 || height < 1 || height > 4096 || laneH < 1 || laneH > Math.floor(height / channels)){
      return { ok: false, error: 'invalid spectrogram dimensions' };
    }
    if (span < 1 || pcmLen < 0) return { ok: false, error: 'invalid span or pcmLen' };
    const packed = (flags & 1) !== 0;
    if (packed && pcmLen !== width * fftSize) return { ok: false, error: 'packed pcmLen mismatch' };

    const expectedBytes = XSPC_HEADER_BYTES + channels * pcmLen * 4;
    if (ab.byteLength !== expectedBytes) return { ok: false, error: 'spectrogram payload byte length mismatch' };

    vlo = Number.isFinite(vlo) ? Math.max(0, Math.min(1, vlo)) : 0;
    vhi = Number.isFinite(vhi) ? Math.max(0, Math.min(1, vhi)) : 1;
    if (vhi - vlo < 0.01){ vlo = 0; vhi = 1; }

    const pcm = [];
    for (let c = 0; c < channels; c++){
      pcm.push(new Float32Array(ab, XSPC_HEADER_BYTES + c * pcmLen * 4, pcmLen));
    }

    return {
      ok: true,
      request: {
        flags,
        packed,
        channels,
        fftSize,
        sampleRate,
        pcmOffset,
        pcmLen,
        start,
        span,
        width,
        height,
        laneH,
        vlo,
        vhi,
        pcm
      }
    };
  }

  function buildRowMap(laneH, fftSize, sr, vlo, vhi){
    const lo = new Int32Array(laneH);
    const hi = new Int32Array(laneH);
    const frac = new Float32Array(laneH);
    const mode = new Uint8Array(laneH);

    const half = fftSize >> 1;
    const maxHz = Math.min(20000.0, sr * 0.5 * 0.98);
    const binHz = sr / fftSize;
    const ratio = Math.max(1.0001, maxHz / MIN_HZ);
    const freqAt = (/** @type {number} */ y) => MIN_HZ * Math.pow(ratio, vlo + (vhi - vlo) * (1.0 - y / laneH));

    for (let y = 0; y < laneH; y++){
      const fTop = freqAt(y);
      const fBot = freqAt(y + 1);
      const fMid = freqAt(y + 0.5);
      const b0 = Math.floor(fBot / binHz);
      const b1 = Math.ceil(fTop / binHz);
      if (b1 - b0 > 2){
        mode[y] = 1;
        lo[y] = Math.max(0, Math.min(half, b0));
        hi[y] = Math.max(0, Math.min(half, b1));
      } else {
        const b = fMid / binHz;
        const fl = Math.floor(b);
        const clamped = Math.max(0, Math.min(half - 1, fl));
        lo[y] = clamped;
        hi[y] = clamped + 1;
        frac[y] = Math.fround(b - fl);
      }
    }
    return { lo, hi, frac, mode };
  }

  function fillLaneColumn(/** @type {Uint8Array} */ levels, width, laneH, rmap, /** @type {number} */ topRow, /** @type {number} */ x, /** @type {Float32Array} */ pw){
    const { lo, hi, frac, mode } = rmap;
    for (let y = 0; y < laneH; y++){
      let p = 0;
      if (mode[y]){
        const b0 = lo[y];
        const b1 = hi[y];
        let acc = 0;
        for (let b = b0; b <= b1; b++) acc = Math.fround(acc + pw[b]);
        p = Math.fround(acc / (b1 - b0 + 1));
      } else {
        const fr = frac[y];
        p = Math.fround(Math.fround(pw[lo[y]] * Math.fround(1 - fr)) + Math.fround(pw[hi[y]] * fr));
      }
      const db = p > 1e-14 ? 10.0 * Math.log10(p) : -140.0;
      const q = Math.round((db + 127.5) * 2.0);
      levels[(topRow + y) * width + x] = q < 0 ? 0 : (q > 255 ? 255 : q);
    }
  }

  function makeHannSymmetric(n){
    if (root && root.__XenFFT && typeof root.__XenFFT.hann === 'function'){
      return root.__XenFFT.hann(n, false);
    }
    const w = new Float64Array(n);
    const d = Math.max(1, n - 1);
    const tau = Math.PI * 2;
    for (let i = 0; i < n; i++){
      w[i] = 0.5 - 0.5 * Math.cos((tau * i) / d);
    }
    return w;
  }

  let cachedWasmFft = undefined;
  function resolveFftEngine(opts){
    const wanted = opts && (opts.engine === 'wasm' || opts.engine === 'js') ? opts.engine : 'auto';
    const fftLib = (opts && opts.fftLib) || (root && root.__XenFFT) || null;
    const jsFft = fftLib && typeof fftLib.jsFFT === 'function'
      ? fftLib.jsFFT
      : (fftLib && typeof fftLib.fft === 'function' ? fftLib.fft : null);
    if (!jsFft){
      return { ok: false, error: 'FFT library unavailable' };
    }
    if (wanted === 'js' || (opts && opts.disableWasm === true)){
      return {
        ok: true,
        engine: 'js',
        fft: jsFft,
        instantiateMs: 0,
        fallbackReason: opts && opts.disableWasm === true ? 'wasm-disabled' : null
      };
    }

    const t0 = nowMs();
    let wasmFn = null;
    let /** @type {string | null} */ fallbackReason = null;
    if (opts && typeof opts.createWasmFFT === 'function'){
      try { wasmFn = opts.createWasmFFT(); } catch (_) { wasmFn = null; fallbackReason = 'wasm-init-error'; }
    } else if (typeof WebAssembly === 'undefined'){
      fallbackReason = 'webassembly-unavailable';
    } else if (cachedWasmFft !== undefined){
      wasmFn = cachedWasmFft;
      if (!wasmFn) fallbackReason = 'wasm-unavailable';
    } else if (fftLib && typeof fftLib.createWasmFFT === 'function'){
      try {
        wasmFn = fftLib.createWasmFFT();
      } catch (_) {
        wasmFn = null;
        fallbackReason = 'wasm-init-error';
      }
      cachedWasmFft = wasmFn || null;
      if (!wasmFn && !fallbackReason) fallbackReason = 'wasm-selfcheck-failed';
    } else {
      fallbackReason = 'wasm-factory-missing';
    }
    const instantiateMs = nowMs() - t0;

    if (wasmFn){
      return { ok: true, engine: 'wasm', fft: wasmFn, instantiateMs, fallbackReason: null };
    }
    if (wanted === 'wasm' && opts && opts.strictWasm === true){
      return { ok: false, error: fallbackReason || 'wasm unavailable', instantiateMs };
    }
    return { ok: true, engine: 'js', fft: jsFft, instantiateMs, fallbackReason: fallbackReason || 'wasm-fallback' };
  }

  function renderXspcV1(buffer, opts = {}){
    const totalStart = nowMs();
    const isCancelled = () => {
      if (opts && opts.signal && opts.signal.aborted) return true;
      if (opts && typeof opts.isCancelled === 'function'){
        try { return !!opts.isCancelled(); } catch (_) { return false; }
      }
      return false;
    };

    if (isCancelled()){
      return {
        ok: false,
        cancelled: true,
        engine: 'none',
        fallbackReason: null,
        levels: null,
        width: 0,
        height: 0,
        timingMs: { instantiateMs: 0, decodeMs: 0, computeMs: 0, totalMs: nowMs() - totalStart }
      };
    }

    const eng = resolveFftEngine(opts);
    if (!eng.ok){
      return {
        ok: false,
        cancelled: false,
        error: eng.error,
        engine: 'none',
        fallbackReason: eng.error,
        levels: null,
        width: 0,
        height: 0,
        timingMs: { instantiateMs: eng.instantiateMs || 0, decodeMs: 0, computeMs: 0, totalMs: nowMs() - totalStart }
      };
    }

    const decStart = nowMs();
    const parsed = parseXspcV1(buffer);
    const decodeMs = nowMs() - decStart;
    if (!parsed.ok){
      return {
        ok: false,
        cancelled: false,
        error: parsed.error,
        engine: eng.engine,
        fallbackReason: eng.fallbackReason,
        levels: null,
        width: 0,
        height: 0,
        timingMs: { instantiateMs: eng.instantiateMs, decodeMs, computeMs: 0, totalMs: nowMs() - totalStart }
      };
    }

    const req = /** @type {any} */ (parsed.request);
    const N = req.fftSize;
    const half = N >> 1;
    const W = req.width;
    const H = req.height;
    const laneH = req.laneH;
    const stereo = req.channels === 2;
    const packed = req.packed;
    const ch0 = req.pcm[0];
    const ch1 = stereo ? req.pcm[1] : null;
    const pcmLen = req.pcmLen;

    const compStart = nowMs();
    const levels = new Uint8Array(W * H);
    const hann = makeHannSymmetric(N);
    const rmap = buildRowMap(laneH, N, req.sampleRate, req.vlo, req.vhi);
    const quarter = N * 0.25;
    const norm = 1.0 / (quarter * quarter);
    const pairNorm = norm * 0.25;

    const re = new Float64Array(N);
    const im = new Float64Array(N);
    const pwL = new Float32Array(half + 1);
    const pwR = /** @type {Float32Array} */ (stereo ? new Float32Array(half + 1) : null);
    const fftRun = eng.fft;

    for (let x = 0; x < W; x++){
      if ((x & 7) === 0 && isCancelled()){
        const computeMs = nowMs() - compStart;
        return {
          ok: false,
          cancelled: true,
          engine: eng.engine,
          fallbackReason: eng.fallbackReason,
          levels: null,
          width: W,
          height: H,
          timingMs: { instantiateMs: eng.instantiateMs, decodeMs, computeMs, totalMs: nowMs() - totalStart }
        };
      }

      let s0 = 0;
      if (packed){
        s0 = x * N;
      } else {
        const centre = Math.round(req.start + ((x + 0.5) / W) * req.span);
        s0 = centre - half - req.pcmOffset;
      }

      if (stereo){
        for (let i = 0; i < N; i++){
          const j = s0 + i;
          const wi = hann[i];
          if (j >= 0 && j < pcmLen){
            const lv = ch0[j];
            const rv = ch1[j];
            re[i] = (Number.isFinite(lv) ? lv : 0) * wi;
            im[i] = (Number.isFinite(rv) ? rv : 0) * wi;
          } else {
            re[i] = 0;
            im[i] = 0;
          }
        }
        fftRun(re, im, false, false);
        pwL[0] = Math.fround(re[0] * re[0] * norm);
        pwR[0] = Math.fround(im[0] * im[0] * norm);
        for (let k = 1; k < half; k++){
          const nk = N - k;
          const rk = re[k], ik = im[k];
          const rn = re[nk], in_ = im[nk];
          const lr = rk + rn, li = ik - in_;
          const rr = ik + in_, ri = rn - rk;
          pwL[k] = Math.fround((lr * lr + li * li) * pairNorm);
          pwR[k] = Math.fround((rr * rr + ri * ri) * pairNorm);
        }
        pwL[half] = Math.fround(re[half] * re[half] * norm);
        pwR[half] = Math.fround(im[half] * im[half] * norm);
        fillLaneColumn(levels, W, laneH, rmap, 0, x, pwL);
        fillLaneColumn(levels, W, laneH, rmap, laneH, x, pwR);
      } else {
        for (let i = 0; i < N; i++){
          const j = s0 + i;
          if (j >= 0 && j < pcmLen){
            const lv = ch0[j];
            re[i] = (Number.isFinite(lv) ? lv : 0) * hann[i];
          } else {
            re[i] = 0;
          }
          im[i] = 0;
        }
        fftRun(re, im, false, false);
        for (let k = 0; k <= half; k++){
          pwL[k] = Math.fround((re[k] * re[k] + im[k] * im[k]) * norm);
        }
        fillLaneColumn(levels, W, laneH, rmap, 0, x, pwL);
      }
    }

    const computeMs = nowMs() - compStart;
    return {
      ok: true,
      cancelled: false,
      engine: eng.engine,
      fallbackReason: eng.fallbackReason,
      levels,
      width: W,
      height: H,
      laneH,
      channels: req.channels,
      timingMs: {
        instantiateMs: eng.instantiateMs,
        decodeMs,
        computeMs,
        totalMs: nowMs() - totalStart
      }
    };
  }

  function createWorkerSource(){
    const fftBootstrap = root && root.__XenFFT && typeof root.__XenFFT.workerSource === 'function'
      ? root.__XenFFT.workerSource()
      : '';
    return [
      fftBootstrap,
      '(' + __xenInstallSpectralWasmPilot.toString() + ')(self);',
      'const __cancelledIds = new Set();',
      'self.onmessage = function(ev){',
      '  const msg = ev && ev.data;',
      '  if (!msg || typeof msg !== "object") return;',
      '  if (msg.type === "cancel"){ __cancelledIds.add(msg.id); return; }',
      '  if (msg.type === "render"){',
      '    const id = msg.id;',
      '    const res = self.__XenSpectralWasmPilot.renderXspcV1(msg.buffer, {',
      '      engine: msg.engine || "auto",',
      '      disableWasm: !!msg.disableWasm,',
      '      isCancelled: () => __cancelledIds.has(id)',
      '    });',
      '    __cancelledIds.delete(id);',
      '    const transfer = (res && res.levels && res.levels.buffer) ? [res.levels.buffer] : [];',
      '    self.postMessage({ id, result: res }, transfer);',
      '  }',
      '};'
    ].join('\n');
  }

  let pilotEnabled = false;
  const api = Object.freeze({
    XSPC_HEADER_BYTES,
    parseXspcV1,
    renderXspcV1,
    createWorkerSource,
    resetWasmCache(){ cachedWasmFft = undefined; },
    isEnabled(){ return pilotEnabled; },
    setEnabled(next){ pilotEnabled = !!next; return pilotEnabled; }
  });

  if (root && typeof root === 'object'){
    root.__XenSpectralWasmPilot = api;
  }
  if (typeof module !== 'undefined' && module.exports){
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
