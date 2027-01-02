/**
 * Core Audio DSP Primitives — FFT/IFFT (JS + Embedded WASM), Windows & Filters
 *
 * Part of js-010-main-bundle. Provides radix-2 FFT/IFFT transforms, Hann/Kaiser
 * analysis windows, embedded WASM FFT accelerator payload, and numeric DSP helpers.
 */

/* WAVE-3: Canonical DSP & Worker primitives shared across Live Room, Spectral Forge,
 * Wave Editor, Fractalia, Nodal Sound Design, Emilia, and offline Workers.
 * Loaded eagerly before js-010-main-bundle and also importable in Node tests. */
(function __xenInstallDspPrimitives(root) {
  "use strict";
  const TAU = Math.PI * 2;

  function __xenCreateFFT() {
    const plans = new Map();
    const hanns = new Map();
    /** @param {number} n */ function plan(n) {
      if (!Number.isInteger(n) || n < 2 || (n & (n - 1)) !== 0)
        throw new Error("FFT requires a power of two.");
      let p = plans.get(n);
      if (p) return p;
      const bits = Math.round(Math.log2(n));
      const rev = new Uint32Array(n);
      const halfN = n >> 1;
      const cos = new Float64Array(halfN);
      const sin = new Float64Array(halfN);
      const sinNeg = new Float64Array(halfN);
      let swapCount = 0;
      for (let i = 0; i < n; i++) {
        let r = 0,
          x = i;
        for (let b = 0; b < bits; b++) {
          r = (r << 1) | (x & 1);
          x >>= 1;
        }
        rev[i] = r;
        if (r > i) swapCount++;
      }
      const swapA = new Uint32Array(swapCount);
      const swapB = new Uint32Array(swapCount);
      for (let i = 0, idx = 0; i < n; i++) {
        const r = rev[i];
        if (r > i) {
          swapA[idx] = i;
          swapB[idx] = r;
          idx++;
        }
      }
      for (let i = 0; i < halfN; i++) {
        const a = (TAU * i) / n;
        const s = Math.sin(a);
        cos[i] = Math.cos(a);
        sin[i] = s;
        sinNeg[i] = -s;
      }
      p = { n, bits, rev, swapA, swapB, cos, sin, sinNeg };
      plans.set(n, p);
      return p;
    }
    function fft(/** @type {Float64Array | Float32Array} */ re, /** @type {Float64Array | Float32Array} */ im, inverse = false, normalize = true) {
      const n = re.length;
      if (n !== im.length || n < 2 || (n & (n - 1)) !== 0)
        throw new Error("FFT requires a power of two.");
      const { bits, swapA, swapB, cos, sin, sinNeg } = plan(n);
      for (let p = 0, sc = swapA.length; p < sc; p++) {
        const i = swapA[p],
          j = swapB[p];
        let t = re[i];
        re[i] = re[j];
        re[j] = t;
        t = im[i];
        im[i] = im[j];
        im[j] = t;
      }
      const sinT = inverse ? sin : sinNeg;
      const sgn = inverse ? 1 : -1;
      let /** @type {number} */ size;
      if (n >= 4 && (bits & 1) === 0) {
        for (let i = 0; i < n; i += 4) {
          const r0 = re[i],
            i0 = im[i],
            r1 = re[i + 1],
            i1 = im[i + 1];
          const r2 = re[i + 2],
            i2 = im[i + 2],
            r3 = re[i + 3],
            i3 = im[i + 3];
          const a0r = r0 + r1,
            a0i = i0 + i1,
            a1r = r0 - r1,
            a1i = i0 - i1;
          const b0r = r2 + r3,
            b0i = i2 + i3,
            b1r = r2 - r3,
            b1i = i2 - i3;
          re[i] = a0r + b0r;
          im[i] = a0i + b0i;
          re[i + 2] = a0r - b0r;
          im[i + 2] = a0i - b0i;
          re[i + 1] = a1r - sgn * b1i;
          im[i + 1] = a1i + sgn * b1r;
          re[i + 3] = a1r + sgn * b1i;
          im[i + 3] = a1i - sgn * b1r;
        }
        size = 16;
      } else {
        for (let i = 0; i < n; i += 2) {
          const r0 = re[i],
            i0 = im[i],
            r1 = re[i + 1],
            i1 = im[i + 1];
          re[i] = r0 + r1;
          im[i] = i0 + i1;
          re[i + 1] = r0 - r1;
          im[i + 1] = i0 - i1;
        }
        size = 8;
      }
      for (; size <= n; size <<= 2) {
        const q = size >> 2,
          h = size >> 1,
          q3 = q + h,
          step = n / size;
        for (let s = 0; s < n; s += size) {
          const k0 = s,
            k1 = s + q,
            k2 = s + h,
            k3 = s + q3;
          {
            const r0 = re[k0],
              m0 = im[k0],
              r1 = re[k1],
              m1 = im[k1];
            const r2 = re[k2],
              m2 = im[k2],
              r3 = re[k3],
              m3 = im[k3];
            const a0r = r0 + r1,
              a0i = m0 + m1,
              a1r = r0 - r1,
              a1i = m0 - m1;
            const b0r = r2 + r3,
              b0i = m2 + m3,
              b1r = r2 - r3,
              b1i = m2 - m3;
            re[k0] = a0r + b0r;
            im[k0] = a0i + b0i;
            re[k2] = a0r - b0r;
            im[k2] = a0i - b0i;
            re[k1] = a1r - sgn * b1i;
            im[k1] = a1i + sgn * b1r;
            re[k3] = a1r + sgn * b1i;
            im[k3] = a1i - sgn * b1r;
          }
          for (let j = 1, t1 = step; j < q; j++, t1 += step) {
            const t2 = t1 << 1;
            const w1r = cos[t1],
              w1i = sinT[t1];
            const w2r = cos[t2],
              w2i = sinT[t2];
            const w3r = w1r * w2r - w1i * w2i,
              w3i = w1r * w2i + w1i * w2r;
            const i0 = s + j,
              i1 = i0 + q,
              i2 = i0 + h,
              i3 = i0 + q3;
            const r0 = re[i0],
              m0 = im[i0];
            const x1r = re[i1],
              x1i = im[i1],
              r1 = x1r * w2r - x1i * w2i,
              m1 = x1r * w2i + x1i * w2r;
            const x2r = re[i2],
              x2i = im[i2],
              r2 = x2r * w1r - x2i * w1i,
              m2 = x2r * w1i + x2i * w1r;
            const x3r = re[i3],
              x3i = im[i3],
              r3 = x3r * w3r - x3i * w3i,
              m3 = x3r * w3i + x3i * w3r;
            const a0r = r0 + r1,
              a0i = m0 + m1,
              a1r = r0 - r1,
              a1i = m0 - m1;
            const b0r = r2 + r3,
              b0i = m2 + m3,
              b1r = r2 - r3,
              b1i = m2 - m3;
            re[i0] = a0r + b0r;
            im[i0] = a0i + b0i;
            re[i2] = a0r - b0r;
            im[i2] = a0i - b0i;
            re[i1] = a1r - sgn * b1i;
            im[i1] = a1i + sgn * b1r;
            re[i3] = a1r + sgn * b1i;
            im[i3] = a1i - sgn * b1r;
          }
        }
      }
      if (inverse && normalize) {
        const inv = 1 / n;
        for (let i = 0; i < n; i++) {
          re[i] *= inv;
          im[i] *= inv;
        }
      }
    }
    function nextPowerOfTwo(/** @type {number} */ value) {
      let n = 1;
      while (n < value) n <<= 1;
      return n;
    }
    function fftMag(input) {
      const n = input.length;
      const re = new Float64Array(n);
      const im = new Float64Array(n);
      re.set(input);
      fft(re, im, false);
      const half = n >> 1;
      const mag = new Float64Array(half);
      for (let k = 0; k < half; k++) {
        const rr = re[k],
          ii = im[k];
        mag[k] = Math.sqrt(rr * rr + ii * ii);
      }
      return mag;
    }
    function fftMagnitudesReal(input) {
      const n = nextPowerOfTwo(Math.max(2, input.length));
      const re = new Float32Array(n);
      const im = new Float32Array(n);
      re.set(input);
      fft(re, im, false);
      const mags = new Float32Array((n >> 1) + 1);
      const inv = 1 / n;
      for (let i = 0; i < mags.length; i++) {
        mags[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i]) * inv;
      }
      return mags;
    }
    /** @param {number} n @param {boolean | "periodic0"} [periodic] */
    function hann(n, periodic = false) {
      const key = periodic === "periodic0" ? "p0:" + n : periodic ? -n : n;
      let w = hanns.get(key);
      if (!w) {
        w = new Float64Array(n);
        if (periodic === "periodic0") {
          for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((TAU * i) / n);
        } else if (periodic) {
          for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((TAU * (i + 0.5)) / n);
        } else {
          const d = Math.max(1, n - 1);
          for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((TAU * i) / d);
        }
        hanns.set(key, w);
      }
      return w;
    }
    return Object.freeze({ plan, fft, nextPowerOfTwo, fftMag, fftMagnitudesReal, hann });
  }

  /* NATIVE-PATH-01: optional C++ FFT kernel (native/dsp/xen_fft.cpp -> wasm32 SIMD128, built and embedded by
   * tools/native/build_fft_wasm.sh). Same contract as fft(re, im, inverse, normalize). Float32Array calls use the f32
   * kernel, Float64Array calls the f64 kernel, so every caller keeps its precision class; any other type, size or a
   * missing WebAssembly falls back to the JS FFT. Off unless enabled (?fft=wasm, localStorage or
   * globalThis.__XEN_FFT_ENGINE): the JS FFT stays the reference. */
  const __xenFftWasmBase64 =
    /*XEN-FFT-WASM-BEGIN sha256:d0a5a92f06956e972a53c65600e9a099207a6714f63db8118439b5acfb31dd27 bytes:3437*/ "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aiIqKgIAIAKUOAIAIAlBhIiAgABqIClBBGoqAgAgApQ4AgAgCUGEiJCAAGogKkEEaioCACAClDgCACAGQQhqIQYgBUEIaiEFICZBCGohJiAoQX5qIigNAAsLC4gMCRl/AnwBewF8AXsBfwR7CH8DfEGAgAQgAG0hAwJAAkAgAEEBdSIEQQFODQBBgIjQgAAhBUGAiLCAACEGDAELQYCI0IEAIQdBgIiwgQAhCEGAiNCAACEJQYCIsIAAIQpBASELA0AgBEEBIARBAUsbIQwgC0EEdCENIAtB/v///wFxIQ4gC0EBcSIPIAtrIRAgCCIGIAtBA3QiEWohEiAHIgUgEWohEyAKIgggBCALbEEDdCIKaiEUIAkiByAKaiEVQQAhFiALQQJIIRcgCCEYIAchGSAGIRogBSEbA0AgFiALbCADbEEDdCIJQYCIgIEAaisDACIcmiAcIAEbIh39FCEeIAlBgIjwgABqKwMAIh/9FCEgQQAhIQJAIBcNAEEAIQlBACEKA0AgFCAJav0AAAAhIiAbIAlqIBkgCWr9AAAAIiMgFSAJav0AAAAiJP3wAf0LAAAgGiAJaiAiIBggCWr9AAAAIiX98AH9CwAAIBMgCWogHiAlICL98QEiIv3yASAgICMgJP3xASIj/fIB/fAB/QsAACASIAlqICAgIv3yASAeICP98gH98QH9CwAAIAlBEGohCSAKQQRqISYgCkECaiIhIQogJiALTA0ACwsCQCALICFMDQACQCALICFrIgpBAkkNACAORQ0AICFBA3QhCSAQICFqIScgISAKIA9raiEhIBMhCiASISYgGyEoIBohKSAVISogFCErIBkhLCAYIS0DQCArIAlq/QADACEiICggCWogLCAJav0AAwAiIyAqIAlq/QADACIk/fAB/QsDACApIAlqICIgLSAJav0AAwAiJf3wAf0LAwAgCiAJaiAlICL98QEiIiAe/fIBICAgIyAk/fEBIiP98gH98AH9CwMAICYgCWogIiAg/fIBIB4gI/3yAf3xAf0LAwAgCkEQaiEKICZBEGohJiAoQRBqISggKUEQaiEpICpBEGohKiArQRBqISsgLEEQaiEsIC1BEGohLSAnQQJqIicNAAsgD0UNAQsgIUEDdCEJIAsgIWshISAYIQogGSEmIBQhKCAVISkgGiEqIBshKyASISwgEyEtA0AgKCAJaisDACEcICsgCWogJiAJaisDACIuICkgCWorAwAiL6A5AwAgKiAJaiAcIAogCWorAwAiMKA5AwAgLSAJaiAwIByhIhwgHaIgHyAuIC+hIi6ioDkDACAsIAlqIBwgH6IgHSAuoqE5AwAgCkEIaiEKICZBCGohJiAoQQhqISggKUEIaiEpICpBCGohKiArQQhqISsgLEEIaiEsIC1BCGohLSAhQX9qIiENAAsLIBggEWohGCAZIBFqIRkgFCARaiEUIBUgEWohFSAaIA1qIRogGyANaiEbIBIgDWohEiATIA1qIRMgFkEBaiIWIAxHDQALIAtBAXQhCyAEQQJJISYgBiEKIAUhCSAEQQF2IQQgJkUNAAsLAkAgAEEBSA0AIAJEAAAAAAAA8D9iIAZBgIiwgABHckUNAEEAISYCQCAAQQpJDQBBgIjQgAAgBmtBEEkNACAFQYCIsIAAa0EQSQ0AQYCI0IAAQYCIsIAAa0EQSQ0AQYCIsIAAIAZrQRBJDQBBgIjQgAAgBWtBEEkNACAC/RQhHkEAIQkgAEF+cSImIQoDQCAJQYCIsIAAaiAGIAlq/QADACAe/fIB/QsEACAJQYCI0IAAaiAFIAlq/QADACAe/fIB/QsEACAJQRBqIQkgCkF+aiIKDQALICYgAEYNAQsgJiEJAkAgAEEBcUUNACAmQQN0IglBgIiwgABqIAYgCWorAwAgAqI5AwAgCUGAiNCAAGogBSAJaisDACACojkDACAmQQFyIQkLICYgAEF/akYNACAJQQN0IQogACAJayEoQQAhJgNAIAogJmoiCUGAiLCAAGogBiAKaiIpKwMAIAKiOQMAIAlBgIjQgABqIAUgCmoiKisDACACojkDACAJQYiIsIAAaiApQQhqKwMAIAKiOQMAIAlBiIjQgABqICpBCGorAwAgAqI5AwAgBkEQaiEGIAVBEGohBSAmQRBqISYgKEF+aiIoDQALCws="; /*XEN-FFT-WASM-END*/
  function __xenCreateWasmFFT(/** @type {string} */ b64, fallback) {
    try {
      if (typeof WebAssembly === "undefined" || !b64 || typeof atob !== "function") return null;
      const bin = atob(b64),
        bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const X = /** @type {any} */ (new WebAssembly.Instance(new WebAssembly.Module(bytes), {}).exports);
      const MAX = X.xen_fft_maxn(),
        H = MAX >> 1,
        mem = X.memory.buffer;
      const k32 = {
        re: new Float32Array(mem, X.xen_fft_f32_re(), MAX),
        im: new Float32Array(mem, X.xen_fft_f32_im(), MAX),
        run: X.xen_fft_f32
      };
      const k64 = {
        re: new Float64Array(mem, X.xen_fft_f64_re(), MAX),
        im: new Float64Array(mem, X.xen_fft_f64_im(), MAX),
        run: X.xen_fft_f64
      };
      const wr32 = new Float32Array(mem, X.xen_fft_f32_wr(), H),
        wi32 = new Float32Array(mem, X.xen_fft_f32_wi(), H);
      const wr64 = new Float64Array(mem, X.xen_fft_f64_wr(), H),
        wi64 = new Float64Array(mem, X.xen_fft_f64_wi(), H);
      for (let k = 0; k < H; k++) {
        const a = (Math.PI * 2 * k) / MAX,
          c = Math.cos(a),
          s = -Math.sin(a);
        wr32[k] = wr64[k] = c;
        wi32[k] = wi64[k] = s;
      }
      const wasmFft = function fft(/** @type {Float64Array} */ re, /** @type {Float64Array} */ im, inverse = false, normalize = true) {
        const n = re.length;
        const K =
          re instanceof Float64Array && im instanceof Float64Array
            ? k64
            : re instanceof Float32Array && im instanceof Float32Array
              ? k32
              : null;
        if (!K || n < 4 || n > MAX || n !== im.length || (n & (n - 1)) !== 0)
          return fallback(re, im, inverse, normalize);
        K.re.set(re);
        K.im.set(im);
        K.run(n, inverse ? 1 : 0, inverse && normalize ? 1 / n : 1);
        re.set(K.re.subarray(0, n));
        im.set(K.im.subarray(0, n));
      };
      // Self-check against the JS FFT before use: a broken module never replaces the reference.
      const r = new Float64Array(64),
        m = new Float64Array(64);
      for (let i = 0; i < 64; i++) {
        r[i] = Math.sin(i * 0.7) + 0.3 * Math.cos(i * 2.1);
        m[i] = Math.sin(i * 0.13);
      }
      const r2 = r.slice(),
        m2 = m.slice();
      wasmFft(r, m, false);
      fallback(r2, m2, false);
      for (let i = 0; i < 64; i++)
        if (!(Math.abs(r[i] - r2[i]) < 1e-9 && Math.abs(m[i] - m2[i]) < 1e-9)) return null;
      return wasmFft;
    } catch (_) {
      return null;
    }
  }
  function __xenFftEngineWanted() {
    try {
      if (typeof location !== "undefined" && location.search) {
        const q = new URLSearchParams(location.search).get("fft");
        if (q === "wasm" || q === "js") return q;
      }
    } catch (_) {}
    try {
      const v =
        typeof localStorage !== "undefined" ? localStorage.getItem("xensonar.fft-engine.v1") : null;
      if (v === "wasm" || v === "js") return v;
    } catch (_) {}
    return root.__XEN_FFT_ENGINE === "wasm" ? "wasm" : "js";
  }

  let /** @type {string | null} */ cachedWorkerSource = null;
  const fftApi = __xenCreateFFT();
  const wasmFft =
    __xenFftEngineWanted() === "wasm" ? __xenCreateWasmFFT(__xenFftWasmBase64, fftApi.fft) : null;
  const fftEngine = wasmFft ? "wasm" : "js";
  const __XenFFT = Object.freeze({
    plan: fftApi.plan,
    fft: wasmFft || fftApi.fft,
    engine: fftEngine,
    /* A/B: a fresh wasm FFT (or null) beside the active one, and the JS reference. */
    createWasmFFT() {
      return __xenCreateWasmFFT(__xenFftWasmBase64, fftApi.fft);
    },
    jsFFT: fftApi.fft,
    /* Persists the choice; it applies after a reload (Workers are built from workerSource()). */
    setEngine(name) {
      if (name !== "wasm" && name !== "js") throw new Error('FFT engine must be "wasm" or "js".');
      try {
        localStorage.setItem("xensonar.fft-engine.v1", name);
      } catch (_) {}
      return { engine: fftEngine, next: name, reload: name !== fftEngine };
    },
    nextPowerOfTwo: fftApi.nextPowerOfTwo,
    fftMag: fftApi.fftMag,
    fftMagnitudesReal: fftApi.fftMagnitudesReal,
    hann: fftApi.hann,
    workerSource() {
      if (!cachedWorkerSource) {
        cachedWorkerSource =
          fftEngine === "wasm"
            ? "const __XenFFT=(()=>{const TAU=Math.PI*2;const api=(" +
              __xenCreateFFT.toString() +
              ")();const w=(" +
              __xenCreateWasmFFT.toString() +
              ")(" +
              JSON.stringify(__xenFftWasmBase64) +
              ',api.fft);return w?Object.freeze({...api,fft:w,engine:"wasm"}):api;})();if(typeof globalThis!=="undefined")globalThis.__XenFFT=__XenFFT;'
            : "const __XenFFT=(()=>{const TAU=Math.PI*2;return (" +
              __xenCreateFFT.toString() +
              ')();})();if(typeof globalThis!=="undefined")globalThis.__XenFFT=__XenFFT;';
      }
      return cachedWorkerSource;
    }
  });

  function writeAscii(/** @type {DataView} */ view, /** @type {number} */ offset, /** @type {string} */ str) {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  }
  function writeHeader(
    /** @type {DataView} */ view,
    {
      sampleRate,
      channels,
      dataBytes,
      format = 1,
      bitsPerSample = 16,
      factFrames = null,
      riffSize = null
    }
  ) {
    const hasFact = factFrames !== null && factFrames !== undefined;
    const headerBytes = hasFact ? 56 : 44;
    const chunkSize =
      riffSize !== null && riffSize !== undefined ? riffSize : headerBytes - 8 + dataBytes;
    if (!Number.isSafeInteger(dataBytes) || dataBytes < 0 || chunkSize > 0xffffffff)
      throw new Error("WAV segment exceeds RIFF 4 GiB limit.");
    const blockAlign = channels * (bitsPerSample >> 3);
    writeAscii(view, 0, "RIFF");
    view.setUint32(4, chunkSize, true);
    writeAscii(view, 8, "WAVE");
    writeAscii(view, 12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, format, true);
    view.setUint16(22, channels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    if (hasFact) {
      writeAscii(view, 36, "fact");
      view.setUint32(40, 4, true);
      view.setUint32(44, factFrames >>> 0, true);
    }
    const dataAt = hasFact ? 48 : 36;
    writeAscii(view, dataAt, "data");
    view.setUint32(dataAt + 4, dataBytes, true);
    return view;
  }
  function float32StereoHeader(frames, sampleRate) {
    const bytes = frames * 8;
    if (!Number.isSafeInteger(frames) || frames < 1 || bytes > 0xffffffff - 36)
      throw new Error("WAV segment exceeds RIFF 4 GiB limit.");
    const header = new ArrayBuffer(44);
    writeHeader(new DataView(header), {
      sampleRate,
      channels: 2,
      dataBytes: bytes,
      format: 3,
      bitsPerSample: 32
    });
    return header;
  }
  function encodePcm16(channels, sampleRate) {
    const list = Array.isArray(channels) ? channels : [channels];
    const chCount = Math.max(1, list.length);
    let frames = list[0]?.length || 0;
    for (let c = 1; c < list.length; c++) frames = Math.min(frames, list[c]?.length || 0);
    const dataBytes = frames * chCount * 2;
    const buffer = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buffer);
    writeHeader(view, { sampleRate, channels: chCount, dataBytes, format: 1, bitsPerSample: 16 });
    let offset = 44;
    for (let i = 0; i < frames; i++) {
      for (let c = 0; c < chCount; c++) {
        const raw = list[c]?.[i] ?? 0;
        const clamped = Number.isFinite(raw) ? Math.max(-1, Math.min(1, raw)) : 0;
        view.setInt16(offset, Math.round(clamped < 0 ? clamped * 32768 : clamped * 32767), true);
        offset += 2;
      }
    }
    return buffer;
  }
  function encodePcm16Blob(channels, sampleRate) {
    return new Blob([encodePcm16(channels, sampleRate)], { type: "audio/wav" });
  }
  const __XenWav = Object.freeze({
    writeHeader,
    float32StereoHeader,
    encodePcm16,
    encodePcm16Blob
  });

  const trackedUrls = new Set();
  if (typeof root.addEventListener === "function") {
    root.addEventListener("pagehide", () => {
      for (const u of trackedUrls) {
        try {
          URL.revokeObjectURL(u);
        } catch {}
      }
      trackedUrls.clear();
    });
  }
  function trackUrl(/** @type {string} */ url) {
    if (typeof url === "string" && url) trackedUrls.add(url);
    return url;
  }
  function revokeUrl(/** @type {string} */ url) {
    if (!url) return;
    trackedUrls.delete(url);
    try {
      URL.revokeObjectURL(url);
    } catch {}
  }
  function spawnWorker(/** @type {string} */ code, options) {
    if (
      typeof Worker !== "function" ||
      typeof Blob !== "function" ||
      typeof URL?.createObjectURL !== "function"
    )
      throw new Error("Web Worker unavailable");
    const url = trackUrl(URL.createObjectURL(new Blob([code], { type: "text/javascript" })));
    let /** @type {Worker} */ worker;
    try {
      worker = options ? new Worker(url, options) : new Worker(url);
    } catch (error) {
      revokeUrl(url);
      throw error;
    }
    let disposed = false;
    const revoke = () => revokeUrl(url);
    const dispose = () => {
      if (disposed) return;
      disposed = true;
      try {
        worker.terminate();
      } catch {}
      revoke();
    };
    return { worker, url, revoke, dispose };
  }
  function spawnNodalKernel(entryFn, deps, options) {
    const args = (Array.isArray(deps) ? deps : [deps]).map((fn) => fn.toString()).join(",");
    const code = "(" + entryFn.toString() + ")(" + args + ");";
    return spawnWorker(code, options);
  }
  const __XenWorker = Object.freeze({ spawn: spawnWorker, spawnNodalKernel, trackUrl, revokeUrl });

  const curveCache = new Map();
  const MAX_CURVES = 96;
  function tanhCurve(drive = 1, length = 1024, normalized = false) {
    const d = Number.isFinite(drive) ? drive : 1;
    const n = Math.max(2, Math.round(length) || 1024);
    const key = (normalized ? "n:" : "r:") + n + ":" + Math.round(d * 10000);
    let curve = curveCache.get(key);
    if (curve) {
      curveCache.delete(key);
      curveCache.set(key, curve);
      return curve;
    }
    curve = new Float32Array(n);
    const denom = normalized ? Math.tanh(d) || 1 : 1;
    const span = n - 1;
    for (let i = 0; i < n; i++) {
      const x = (i / span) * 2 - 1;
      curve[i] = Math.tanh(x * d) / denom;
    }
    if (curveCache.size >= MAX_CURVES) {
      const oldest = curveCache.keys().next().value;
      if (oldest !== undefined) curveCache.delete(oldest);
    }
    curveCache.set(key, curve);
    return curve;
  }
  const __XenCurves = Object.freeze({ tanh: tanhCurve });

  /* WAVE-5 / CONSOLIDATION: Canonical IndexedDB opener + transaction runner ensuring
     uniform onblocked + onversionchange + abort handling across all stores so multi-tab
     schema upgrades never deadlock Promises. */
  function openIdb(name, version, options = {}) {
    const {
      idb = typeof indexedDB !== "undefined" ? indexedDB : null,
      onUpgrade = null,
      onVersionChange = null,
      onBlocked = null,
      onClose = null,
      unavailableMessage = "IndexedDB unavailable.",
      openErrorMessage = "Failed to open IndexedDB.",
      blockedMessage = "IndexedDB upgrade blocked by another tab.",
      blockedErrorName = null,
      timeoutMs = 0
    } = options || {};
    return new Promise((resolve, reject) => {
      if (!idb || typeof idb.open !== "function") {
        reject(new Error(unavailableMessage));
        return;
      }
      let settled = false,
        /** @type {number | null} */ timer = null,
        req = null;
      const done = (/** @type {Error | null} */ err, db) => {
        if (settled) return;
        settled = true;
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        if (err) reject(err);
        else resolve(db);
      };
      if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
        timer = setTimeout(() => done(new Error(openErrorMessage)), timeoutMs);
      }
      try {
        req = version === undefined || version === null ? idb.open(name) : idb.open(name, version);
      } catch (error) {
        done(error);
        return;
      }
      if (typeof onUpgrade === "function") {
        req.onupgradeneeded = (event) => {
          try {
            onUpgrade(req.result, event, req.transaction);
          } catch (error) {
            done(error);
          }
        };
      }
      req.onblocked = (event) => {
        if (typeof onBlocked === "function") {
          try {
            if (onBlocked(event) === false) return;
          } catch (error) {
            done(error);
            return;
          }
        }
        const err = new Error(blockedMessage);
        if (blockedErrorName) err.name = blockedErrorName;
        done(err);
      };
      req.onerror = () => done(req.error || new Error(openErrorMessage));
      req.onsuccess = () => {
        const db = req.result;
        if (settled) {
          try {
            db.close();
          } catch {}
          return;
        }
        db.onversionchange = () => {
          try {
            db.close();
          } catch {}
          if (typeof onVersionChange === "function") {
            try {
              onVersionChange(db);
            } catch {}
          }
        };
        if (typeof onClose === "function") {
          const prevClose = db.onclose;
          db.onclose = (event) => {
            try {
              onClose(db, event);
            } catch {}
            try {
              prevClose?.call(db, event);
            } catch {}
          };
        }
        done(null, db);
      };
    });
  }
  function runIdbTx(db, stores, mode, run, options = {}) {
    const {
      errorMessage = "IndexedDB transaction failed.",
      abortMessage = "IndexedDB transaction aborted."
    } = options || {};
    return new Promise((resolve, reject) => {
      let tx = null,
        result,
        reason = null,
        settled = false;
      const finish = (err, value) => {
        if (settled) return;
        settled = true;
        if (err) reject(err);
        else resolve(value);
      };
      const abortWith = (err) => {
        reason = err instanceof Error ? err : new Error(String(err || abortMessage));
        try {
          tx?.abort();
        } catch {}
      };
      try {
        tx = db.transaction(stores, mode);
        tx.oncomplete = () => finish(null, result);
        tx.onabort = () => finish(reason || tx.error || new Error(abortMessage));
        tx.onerror = () => finish(reason || tx.error || new Error(errorMessage));
        run(
          tx,
          (value) => {
            result = value;
          },
          abortWith
        );
      } catch (err) {
        reason = err;
        if (tx) {
          try {
            tx.abort();
          } catch {}
        }
        finish(err);
      }
    });
  }
  const __XenIDB = Object.freeze({ open: openIdb, tx: runIdbTx });

  /* ---------- 6. Resilient Audio / MP3 Decoder (__XenAudioDecode) ---------- */
  const MP3_SR = {
    3: [44100, 48000, 32000], // MPEG 1
    2: [22050, 24000, 16000], // MPEG 2
    0: [11025, 12000, 8000] // MPEG 2.5
  };
  const MP3_BR = {
    "3_3": [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448, 0], // MPEG1 L1
    "3_2": [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384, 0], // MPEG1 L2
    "3_1": [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0], // MPEG1 L3
    "2_3": [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256, 0], // MPEG2/2.5 L1
    "2_2": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0], // MPEG2/2.5 L2
    "2_1": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0] // MPEG2/2.5 L3
  };

  function parseMpegFrameHeader(/** @type {Uint8Array} */ bytes, /** @type {number} */ offset) {
    if (offset < 0 || offset + 4 > bytes.length) return null;
    const b0 = bytes[offset],
      b1 = bytes[offset + 1],
      b2 = bytes[offset + 2],
      b3 = bytes[offset + 3];
    if (b0 !== 0xff || (b1 & 0xe0) !== 0xe0) return null;
    const version = (b1 >> 3) & 3;
    const layer = (b1 >> 1) & 3;
    if (version === 1 || layer === 0) return null;
    const brIdx = (b2 >> 4) & 15;
    const srIdx = (b2 >> 2) & 3;
    const padding = (b2 >> 1) & 1;
    if (brIdx === 0 || brIdx === 15 || srIdx === 3) return null;
    const sampleRate = MP3_SR[version][srIdx];
    const brKey = (version === 3 ? "3" : "2") + "_" + layer;
    const bitrate = MP3_BR[brKey][brIdx];
    if (!sampleRate || !bitrate) return null;
    const samplesPerFrame = layer === 3 ? 384 : layer === 2 || version === 3 ? 1152 : 576;
    const frameLength =
      layer === 3
        ? (Math.floor((12 * bitrate * 1000) / sampleRate) + padding) * 4
        : Math.floor(((layer === 1 && version !== 3 ? 72 : 144) * bitrate * 1000) / sampleRate) +
          padding;
    if (frameLength < 4 || offset + frameLength > bytes.length) return null;
    const channels = ((b3 >> 6) & 3) === 3 ? 1 : 2;
    return { offset, frameLength, version, layer, bitrate, sampleRate, samplesPerFrame, channels };
  }

  function hasXingOrVbriTag(/** @type {Uint8Array} */ bytes, frame) {
    const end = Math.min(bytes.length, frame.offset + frame.frameLength);
    for (let i = frame.offset + 4; i + 4 <= end; i++) {
      const c0 = bytes[i],
        c1 = bytes[i + 1],
        c2 = bytes[i + 2],
        c3 = bytes[i + 3];
      if (
        (c0 === 0x58 && c1 === 0x69 && c2 === 0x6e && c3 === 0x67) || // Xing
        (c0 === 0x49 && c1 === 0x6e && c2 === 0x66 && c3 === 0x6f) || // Info
        (c0 === 0x56 && c1 === 0x42 && c2 === 0x52 && c3 === 0x49)
      ) {
        // VBRI
        return true;
      }
    }
    return false;
  }

  function stripMp3Metadata(/** @type {Uint8Array} */ bytes) {
    if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes);
    let start = 0;
    let end = bytes.length;
    // Skip one or more leading ID3v2 tags.
    while (
      start + 10 <= end &&
      bytes[start] === 0x49 &&
      bytes[start + 1] === 0x44 &&
      bytes[start + 2] === 0x33
    ) {
      const flags = bytes[start + 5];
      const size =
        ((bytes[start + 6] & 0x7f) << 21) |
        ((bytes[start + 7] & 0x7f) << 14) |
        ((bytes[start + 8] & 0x7f) << 7) |
        (bytes[start + 9] & 0x7f);
      const next = start + 10 + size + (flags & 0x10 ? 10 : 0);
      if (next <= start || next >= end) break;
      start = next;
    }
    // Trim trailing ID3v1 tag ('TAG', 128 bytes).
    if (
      end - start > 128 &&
      bytes[end - 128] === 0x54 &&
      bytes[end - 127] === 0x41 &&
      bytes[end - 126] === 0x47
    ) {
      end -= 128;
    }
    // Trim trailing APEv2 tag ('APETAGEX' footer at end - 32).
    if (
      end - start > 32 &&
      bytes[end - 32] === 0x41 &&
      bytes[end - 31] === 0x50 &&
      bytes[end - 30] === 0x45 &&
      bytes[end - 29] === 0x54 &&
      bytes[end - 28] === 0x41 &&
      bytes[end - 27] === 0x47 &&
      bytes[end - 26] === 0x45 &&
      bytes[end - 25] === 0x58
    ) {
      const dv = new DataView(bytes.buffer, bytes.byteOffset + end - 32, 32);
      const tagSize = dv.getUint32(12, true);
      const flags = dv.getUint32(20, true);
      const total = tagSize + (flags & 0x80000000 ? 32 : 0);
      if (total > 0 && end - total > start) end -= total;
    }
    // Locate the first valid MPEG frame confirmed by a matching consecutive frame.
    const scanLimit = Math.min(end - 4, start + 262144);
    let firstFrame = null;
    for (let i = start; i <= scanLimit; i++) {
      const h1 = parseMpegFrameHeader(bytes, i);
      if (!h1) continue;
      if (h1.offset + h1.frameLength >= end) {
        firstFrame = h1;
        break;
      }
      const h2 = parseMpegFrameHeader(bytes, h1.offset + h1.frameLength);
      if (
        h2 &&
        h2.version === h1.version &&
        h2.layer === h1.layer &&
        h2.sampleRate === h1.sampleRate
      ) {
        firstFrame = h1;
        break;
      }
    }
    if (!firstFrame) return null;
    const xingFrame = hasXingOrVbriTag(bytes, firstFrame);
    const secondOffset = firstFrame.offset + firstFrame.frameLength;
    return {
      start: firstFrame.offset,
      end,
      secondOffset: secondOffset < end ? secondOffset : firstFrame.offset,
      xingFrame,
      firstFrame,
      trimmed: firstFrame.offset > 0 || end < bytes.length
    };
  }

  function parseMpegFrames(/** @type {Uint8Array} */ bytes, start, end) {
    const frames = [];
    let pos = start;
    const limit = Math.min(end, bytes.length);
    while (pos + 4 <= limit) {
      const h = parseMpegFrameHeader(bytes, pos);
      if (h && pos + h.frameLength <= limit) {
        frames.push(h);
        pos += h.frameLength;
      } else {
        pos += 1;
      }
    }
    return frames;
  }

  function looksLikeMp3(/** @type {Uint8Array} */ bytes, name, type) {
    if (/\.mp3$/i.test(name || "") || /mpeg|mp3/i.test(type || "")) return true;
    if (bytes.length >= 3 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33)
      return true;
    if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return true;
    return false;
  }

  async function decodeViaWebCodecsMp3(/** @type {Uint8Array} */ bytes, meta, targetCtx) {
    const AudioDecoderCtor = globalThis.AudioDecoder;
    const EncodedAudioChunkCtor = globalThis.EncodedAudioChunk;
    if (typeof AudioDecoderCtor !== "function" || typeof EncodedAudioChunkCtor !== "function")
      return null;
    const startOffset =
      meta.xingFrame && meta.secondOffset > meta.start ? meta.secondOffset : meta.start;
    const frames = parseMpegFrames(bytes, startOffset, meta.end);
    if (!frames.length) return null;
    const sampleRate = frames[0].sampleRate;
    const numberOfChannels = frames[0].channels;
    if (typeof AudioDecoderCtor.isConfigSupported === "function") {
      const support = await AudioDecoderCtor.isConfigSupported({
        codec: "mp3",
        sampleRate,
        numberOfChannels
      });
      if (!support || !support.supported) return null;
    }
    const chunks = [];
    let outRate = sampleRate;
    let outChannels = numberOfChannels;
    let totalFrames = 0;
    let decodeError = null;
    const decoder = new AudioDecoderCtor({
      output(audioData) {
        try {
          const chCount = audioData.numberOfChannels || outChannels;
          const nFrames = audioData.numberOfFrames || 0;
          outRate = audioData.sampleRate || outRate;
          outChannels = chCount;
          if (nFrames > 0) {
            const fmt = String(audioData.format || "");
            const planes = new Array(chCount);
            if (fmt.endsWith("-planar")) {
              for (let c = 0; c < chCount; c++) {
                const dst = new Float32Array(nFrames);
                audioData.copyTo(dst, { planeIndex: c, format: "f32-planar" });
                planes[c] = dst;
              }
            } else {
              const interleaved = new Float32Array(nFrames * chCount);
              audioData.copyTo(interleaved, { planeIndex: 0, format: "f32" });
              for (let c = 0; c < chCount; c++) {
                const dst = new Float32Array(nFrames);
                for (let i = 0; i < nFrames; i++) dst[i] = interleaved[i * chCount + c];
                planes[c] = dst;
              }
            }
            chunks.push({ planes, frames: nFrames });
            totalFrames += nFrames;
          }
        } catch (err) {
          decodeError = err;
        } finally {
          try {
            audioData.close();
          } catch {}
        }
      },
      error(err) {
        decodeError = err;
      }
    });
    try {
      decoder.configure({ codec: "mp3", sampleRate, numberOfChannels });
      let tsUs = 0;
      for (let i = 0; i < frames.length; i++) {
        if (decodeError) break;
        const f = frames[i];
        const durUs = Math.round((f.samplesPerFrame / f.sampleRate) * 1e6);
        const slice = bytes.subarray(f.offset, f.offset + f.frameLength);
        decoder.decode(
          new EncodedAudioChunkCtor({ type: "key", timestamp: tsUs, duration: durUs, data: slice })
        );
        tsUs += durUs;
      }
      await decoder.flush();
    } finally {
      try {
        decoder.close();
      } catch {}
    }
    if (decodeError || totalFrames <= 0) return null;
    const Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    const buffer =
      targetCtx && typeof targetCtx.createBuffer === "function"
        ? targetCtx.createBuffer(outChannels, totalFrames, outRate)
        : Offline
          ? new Offline(outChannels, 1, outRate).createBuffer(outChannels, totalFrames, outRate)
          : null;
    if (!buffer) return null;
    for (let c = 0; c < outChannels; c++) {
      const out = buffer.getChannelData(c);
      let pos = 0;
      for (let k = 0; k < chunks.length; k++) {
        const src = chunks[k].planes[Math.min(c, chunks[k].planes.length - 1)];
        out.set(src, pos);
        pos += src.length;
      }
    }
    return buffer;
  }

  async function tryDecodeBuffer(/** @type {ArrayBufferLike} */ arrayBuffer, preferredCtx, /** @type {boolean} */ useOffline) {
    if (preferredCtx && !useOffline && typeof preferredCtx.decodeAudioData === "function") {
      return await preferredCtx.decodeAudioData(arrayBuffer);
    }
    const Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (useOffline && Offline) {
      return await new Offline(1, 1, 48000).decodeAudioData(arrayBuffer);
    }
    if (AudioCtx) {
      const ctx = new AudioCtx();
      try {
        return await ctx.decodeAudioData(arrayBuffer);
      } finally {
        try {
          await ctx.close();
        } catch {}
      }
    }
    if (Offline) {
      return await new Offline(1, 1, 48000).decodeAudioData(arrayBuffer);
    }
    throw new Error("AudioContext unavailable.");
  }

  /* STAB-01: memory budget for decoded audio. A decoded file is held several times while it is imported, played and edited
     (measured: 15 min stereo = 318 MB decoded -> 1.6 GB extra during import, 3.4 GB tab while editing). A file beyond the budget is
     refused with a clear message instead of taking the tab down. 40 MiB decoded per GB of device memory (navigator.deviceMemory,
     reported up to 8; unknown -> 8): 320 MiB = about 14 min stereo / 28 min mono at 48 kHz. */
  function decodeBudgetBytes() {
    // Native Desktop is not constrained by a browser tab's memory ceiling: allow up to 1024 MiB (~45 min stereo / 90 min mono).
    if (globalThis.__XenDesktop?.isDesktop) return 1024 * 1024 * 1024;
    const gb = Number(globalThis.navigator?.deviceMemory);
    return Math.max(128, (Number.isFinite(gb) && gb > 0 ? Math.min(8, gb) : 8) * 40) * 1024 * 1024;
  }
  function tooLong(/** @type {number} */ seconds, /** @type {number} */ channels, /** @type {number} */ bytes) {
    const budget = decodeBudgetBytes(),
      mb = (/** @type {number} */ x) => Math.round(x / 1048576);
    const maxStereo = budget / (48000 * 2 * 4) / 60,
      maxMono = budget / (48000 * 4) / 60;
    const e = new Error(
      "Audio too long for this device's memory: " +
        (seconds / 60).toFixed(1) +
        " min " +
        (channels > 1 ? "stereo" : "mono") +
        " needs " +
        mb(bytes) +
        " MB decoded; the safe limit here is " +
        mb(budget) +
        " MB (about " +
        maxStereo.toFixed(0) +
        " min stereo / " +
        maxMono.toFixed(0) +
        " min mono). Please trim the file or convert it to mono first."
    );
    e.code = "XEN_AUDIO_TOO_LONG";
    return e;
  }
  /* A lower bound of the decoded size BEFORE decoding (nothing allocated yet):
     - WAV / RF64, FLAC, Ogg FLAC, AIFF / AIFC from their exact container headers.
     - Confirmed lossy Ogg Vorbis / Opus (at 512 kbit/s upper bound) and confirmed MP3 (at the layer's true max bitrate,
       excluding leading ID3v2 tags / embedded cover art).
     - Any other container (e.g. M4A/ALAC, CAF, Wave64, WebM, unknown) returns null and is checked after decoding by
       checkDecoded() so lossless or artwork-heavy files are never falsely refused by a lossy bitrate guess. */
  function readId3v2Offset(/** @type {Uint8Array} */ head, /** @type {number} */ totalBytes) {
    let at = 0;
    while (
      at + 10 <= head.length &&
      head[at] === 0x49 &&
      head[at + 1] === 0x44 &&
      head[at + 2] === 0x33
    ) {
      if (head[at + 3] === 0xff || head[at + 4] === 0xff) break;
      if ((head[at + 6] | head[at + 7] | head[at + 8] | head[at + 9]) & 0x80) break;
      const flags = head[at + 5];
      const size =
        ((head[at + 6] & 0x7f) << 21) |
        ((head[at + 7] & 0x7f) << 14) |
        ((head[at + 8] & 0x7f) << 7) |
        (head[at + 9] & 0x7f);
      const next = at + 10 + size + (flags & 0x10 ? 10 : 0);
      if (next <= at || next >= totalBytes) break;
      at = next;
    }
    return at;
  }
  function parseFlacStreaminfo(/** @type {Uint8Array} */ head, /** @type {number} */ offset) {
    if (offset < 0 || offset + 42 > head.length) return null;
    if (
      head[offset] !== 0x66 ||
      head[offset + 1] !== 0x4c ||
      head[offset + 2] !== 0x61 ||
      head[offset + 3] !== 0x43
    )
      return null;
    if ((head[offset + 4] & 0x7f) !== 0) return null;
    const blockLen = (head[offset + 5] << 16) | (head[offset + 6] << 8) | head[offset + 7];
    if (blockLen < 34) return null;
    const rate = (head[offset + 18] << 12) | (head[offset + 19] << 4) | (head[offset + 20] >> 4);
    const channels = ((head[offset + 20] >> 1) & 7) + 1;
    const frames =
      (head[offset + 21] & 0x0f) * 0x100000000 +
      head[offset + 22] * 0x1000000 +
      head[offset + 23] * 0x10000 +
      head[offset + 24] * 0x100 +
      head[offset + 25];
    if (!rate || !channels || !frames) return null;
    const seconds = frames / rate;
    return { seconds, channels, bytes: seconds * 44100 * Math.min(2, channels) * 4 };
  }
  function preflightBytes(/** @type {number} */ bytesLength, /** @type {Uint8Array} */ head, name, type) {
    if (!head || !head.length || !Number.isFinite(bytesLength) || bytesLength <= 0) return null;
    const ascii = (/** @type {number} */ a, /** @type {number} */ n) => String.fromCharCode(...head.subarray(a, a + n));
    const v = new DataView(head.buffer, head.byteOffset, head.byteLength);

    // 1. WAV (RIFF/WAVE) and RF64 (RF64/WAVE)
    if (
      head.length >= 44 &&
      (ascii(0, 4) === "RIFF" || ascii(0, 4) === "RF64") &&
      ascii(8, 4) === "WAVE"
    ) {
      let at = 12,
        fmtTag = 0,
        channels = 0,
        rate = 0,
        blockAlign = 0,
        bits = 0,
        ds64DataSize = 0;
      while (at + 8 <= head.length) {
        const id = ascii(at, 4),
          size = v.getUint32(at + 4, true);
        if (id === "ds64" && at + 24 <= head.length) {
          ds64DataSize = v.getUint32(at + 16, true) + v.getUint32(at + 20, true) * 0x100000000;
        } else if (id === "fmt " && at + 24 <= head.length) {
          fmtTag = v.getUint16(at + 8, true);
          channels = v.getUint16(at + 10, true);
          rate = v.getUint32(at + 12, true);
          blockAlign = v.getUint16(at + 20, true);
          bits = v.getUint16(at + 22, true);
        } else if (id === "data" && channels && rate) {
          if (fmtTag !== 1 && fmtTag !== 3 && fmtTag !== 0xfffe) return null;
          const bytesPerFrame = blockAlign || (channels * bits) / 8;
          if (!bytesPerFrame) return null;
          const rawDataSize = size === 0xffffffff && ds64DataSize > 0 ? ds64DataSize : size;
          const avail = Math.max(0, bytesLength - at - 8);
          const dataBytes = rawDataSize > 0 ? Math.min(rawDataSize, avail) : avail;
          const frames = dataBytes / bytesPerFrame;
          const seconds = frames / rate;
          return { seconds, channels, bytes: seconds * 44100 * Math.min(2, channels) * 4 };
        }
        const step = 8 + size + (size & 1);
        if (step <= 8 || at + step <= at) break;
        at += step;
      }
      return null;
    }

    // 2. AIFF / AIFC (FORM/AIFF or FORM/AIFC)
    if (
      head.length >= 38 &&
      ascii(0, 4) === "FORM" &&
      (ascii(8, 4) === "AIFF" || ascii(8, 4) === "AIFC")
    ) {
      let at = 12;
      while (at + 8 <= head.length) {
        const id = ascii(at, 4),
          size = v.getUint32(at + 4, false);
        if (id === "COMM" && at + 26 <= head.length) {
          const channels = v.getUint16(at + 8, false);
          const frames = v.getUint32(at + 10, false);
          const exp = ((head[at + 16] & 0x7f) << 8) | head[at + 17];
          const hi = v.getUint32(at + 18, false);
          const lo = v.getUint32(at + 22, false);
          const rate =
            exp === 0 || exp === 0x7fff
              ? 0
              : (hi * 0x100000000 + lo) * Math.pow(2, exp - 16383 - 63);
          if (channels > 0 && frames > 0 && rate > 0 && Number.isFinite(rate)) {
            const seconds = frames / rate;
            return { seconds, channels, bytes: seconds * 44100 * Math.min(2, channels) * 4 };
          }
          return null;
        }
        const step = 8 + size + (size & 1);
        if (step <= 8 || at + step <= at) break;
        at += step;
      }
      return null;
    }

    // 3. Ogg container (Ogg FLAC, Ogg Vorbis, Opus)
    if (head.length >= 36 && ascii(0, 4) === "OggS") {
      const payloadAt = 27 + head[26];
      if (
        payloadAt + 13 <= head.length &&
        head[payloadAt] === 0x7f &&
        ascii(payloadAt + 1, 4) === "FLAC"
      ) {
        return parseFlacStreaminfo(head, payloadAt + 9);
      }
      if (
        payloadAt + 8 <= head.length &&
        (ascii(payloadAt, 8) === "OpusHead" ||
          (head[payloadAt] === 0x01 && ascii(payloadAt + 1, 6) === "vorbis"))
      ) {
        const seconds = (bytesLength * 8) / 512000;
        return { seconds, channels: 1, bytes: seconds * 44100 * 4 };
      }
      return null;
    }

    // 4. Skip leading ID3v2 tags (present on MP3 and sometimes FLAC; artwork must not count as audio duration).
    const id3Offset = readId3v2Offset(head, bytesLength);

    // 5. Native FLAC (at byte 0 or immediately after an ID3v2 tag)
    if (id3Offset + 4 <= head.length && ascii(id3Offset, 4) === "fLaC") {
      return parseFlacStreaminfo(head, id3Offset);
    }

    // 6. Confirmed MP3 only (verified consecutive MPEG frame sync, or huge ID3v2 tag on an explicit MP3 file).
    if (id3Offset < head.length) {
      const scanLimit = Math.min(head.length - 4, id3Offset + 16384);
      for (let i = id3Offset; i <= scanLimit; i++) {
        const h1 = parseMpegFrameHeader(head, i);
        if (!h1) continue;
        const nextPos = h1.offset + h1.frameLength;
        let confirmed = nextPos === bytesLength;
        if (!confirmed && nextPos + 4 <= head.length) {
          const h2 = parseMpegFrameHeader(head, nextPos);
          if (
            h2 &&
            h2.version === h1.version &&
            h2.layer === h1.layer &&
            h2.sampleRate === h1.sampleRate
          ) {
            confirmed = true;
          }
        }
        if (confirmed) {
          const maxBps = h1.layer === 3 ? 448000 : h1.layer === 2 ? 384000 : 320000;
          const audioBytes = Math.max(0, bytesLength - h1.offset);
          const seconds = (audioBytes * 8) / maxBps;
          return { seconds, channels: 1, bytes: seconds * 44100 * 4 };
        }
      }
    } else if (/\.mp3$/i.test(name || "") || /mpeg|mp3/i.test(type || "")) {
      const audioBytes = Math.max(0, bytesLength - id3Offset);
      const seconds = (audioBytes * 8) / 320000;
      return { seconds, channels: 1, bytes: seconds * 44100 * 4 };
    }

    // 7. Unknown or potentially lossless container (M4A/ALAC, CAF, Wave64, WebM, etc.) -> verify exact size after decoding.
    return null;
  }
  function checkDecoded(buffer) {
    if (buffer && buffer.length * buffer.numberOfChannels * 4 > decodeBudgetBytes())
      throw tooLong(
        buffer.length / buffer.sampleRate,
        buffer.numberOfChannels,
        buffer.length * buffer.numberOfChannels * 4
      );
    if (buffer && typeof globalThis.__xenSealAudioBuffer === "function")
      globalThis.__xenSealAudioBuffer(buffer, 1);
    return buffer;
  }
  async function decodeAudio(input, options) {
    const opts = options || {};
    const isBlob = typeof Blob !== "undefined" && input instanceof Blob;
    const blobName = isBlob && "name" in input && typeof input.name === "string" ? input.name : "";
    const name = opts.name || blobName;
    const type = opts.type || (isBlob && typeof input.type === "string" ? input.type : "");
    const head = await (async () => {
      try {
        if (isBlob)
          return { n: input.size, head: new Uint8Array(await input.slice(0, 65536).arrayBuffer()) };
        if (input instanceof ArrayBuffer)
          return {
            n: input.byteLength,
            head: new Uint8Array(input, 0, Math.min(65536, input.byteLength))
          };
        if (ArrayBuffer.isView(input))
          return {
            n: input.byteLength,
            head: new Uint8Array(input.buffer, input.byteOffset, Math.min(65536, input.byteLength))
          };
      } catch {}
      return null;
    })();
    const pre = head ? preflightBytes(head.n, head.head, name, type) : null;
    if (pre && pre.bytes > decodeBudgetBytes()) throw tooLong(pre.seconds, pre.channels, pre.bytes);
    return checkDecoded(await decodeAudioUnchecked(input, options));
  }
  async function decodeAudioUnchecked(input, options) {
    const opts = options || {};
    const ctx = opts.ctx || null;
    const isBlob = typeof Blob !== "undefined" && input instanceof Blob;
    const blobName = isBlob && "name" in input && typeof input.name === "string" ? input.name : "";
    const name = opts.name || blobName;
    const type = opts.type || (isBlob && typeof input.type === "string" ? input.type : "");
    const readBytes = async () => {
      if (isBlob) return new Uint8Array(await input.arrayBuffer());
      if (input instanceof Uint8Array) return input;
      if (ArrayBuffer.isView(input))
        return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
      if (input instanceof ArrayBuffer) return new Uint8Array(input);
      throw new Error("Unsupported audio input.");
    };

    const desk = globalThis.__XenDesktop;
    let prefersNativeDecode = !!(
      desk &&
      desk.isDesktop &&
      typeof desk.decodeAudio === "function" &&
      (/\.(wav|wave|flac|aif|aiff|aifc|ogg|oga)$/i.test(name) || /(wav|flac|aiff|ogg)/i.test(type))
    );
    if (!prefersNativeDecode && desk && desk.isDesktop && typeof desk.decodeAudio === "function") {
      try {
        let /** @type {Uint8Array | null} */ m4 = null;
        if (isBlob && input.size >= 4) m4 = new Uint8Array(await input.slice(0, 4).arrayBuffer());
        else if (input instanceof Uint8Array && input.byteLength >= 4) m4 = input.subarray(0, 4);
        else if (ArrayBuffer.isView(input) && input.byteLength >= 4)
          m4 = new Uint8Array(input.buffer, input.byteOffset, 4);
        else if (input instanceof ArrayBuffer && input.byteLength >= 4)
          m4 = new Uint8Array(input, 0, 4);
        if (m4 && m4.length === 4) {
          const tag = String.fromCharCode(m4[0], m4[1], m4[2], m4[3]);
          if (
            tag === "RIFF" ||
            tag === "RF64" ||
            tag === "fLaC" ||
            tag === "FORM" ||
            tag === "OggS"
          )
            prefersNativeDecode = true;
        }
      } catch {}
    }

    const tryNativeDesktopDecode = async (payload) => {
      if (!desk || !desk.isDesktop || typeof desk.decodeAudio !== "function") return null;
      try {
        const res = await desk.decodeAudio(payload, name);
        if (res && res.channels && res.channels.length && res.frames > 0 && res.sampleRate > 0) {
          const numCh = res.channels.length;
          const len = res.frames;
          const sr = res.sampleRate;
          if (typeof AudioBuffer === "function") {
            try {
              const ab = new AudioBuffer({ numberOfChannels: numCh, length: len, sampleRate: sr });
              for (let c = 0; c < numCh; c++) ab.copyToChannel(res.channels[c], c);
              return ab;
            } catch {}
          }
          if (ctx && typeof ctx.createBuffer === "function") {
            const ab = ctx.createBuffer(numCh, len, sr);
            for (let c = 0; c < numCh; c++) ab.getChannelData(c).set(res.channels[c]);
            return ab;
          }
          return {
            numberOfChannels: numCh,
            length: len,
            sampleRate: sr,
            duration: len / sr,
            getChannelData: (c) => res.channels[c]
          };
        }
      } catch {}
      return null;
    };

    // Stage 0 (Desktop only): native C++ multi-threaded decoder for WAV/RF64/FLAC/AIFF/OGG (zero GStreamer overhead).
    if (prefersNativeDecode) {
      const nativeDecoded = await tryNativeDesktopDecode(input);
      if (nativeDecoded) return nativeDecoded;
    }

    let firstError = null;
    let /** @type {Uint8Array | null} */ backupBytes = null;
    // Stage 1: zero-copy happy path (no extra buffer copy when Blob can be re-read on error).
    try {
      let /** @type {ArrayBuffer | ArrayBufferLike} */ ab;
      if (isBlob) {
        ab = await input.arrayBuffer();
      } else {
        backupBytes = await readBytes();
        ab = backupBytes.slice().buffer;
      }
      return await tryDecodeBuffer(ab, ctx, !ctx);
    } catch (err) {
      firstError = err;
    }

    // Stage 1b (Desktop fallback): if WebView decodeAudioData failed on an untagged lossless/OGG file, try C++ decoder.
    if (!prefersNativeDecode && desk && desk.isDesktop && typeof desk.decodeAudio === "function") {
      const nativeFallback = await tryNativeDesktopDecode(backupBytes || input);
      if (nativeFallback) return nativeFallback;
    }

    // Stage 2: re-read bytes once for resilient fallback decoding.
    const bytes = backupBytes || (await readBytes());
    if (!bytes || !bytes.length) throw firstError || new Error("Audio file is empty.");

    // Try alternate Web Audio context (AudioContext <-> OfflineAudioContext) on raw bytes.
    try {
      return await tryDecodeBuffer(bytes.slice().buffer, null, !!ctx);
    } catch {}

    // Stage 3: MP3 container cleanup (strip ID3v2/ID3v1/APEv2 & sync to valid MPEG frames).
    if (looksLikeMp3(bytes, name, type)) {
      const meta = stripMp3Metadata(bytes);
      if (meta) {
        if (meta.trimmed) {
          const cleaned = bytes.slice(meta.start, meta.end).buffer;
          try {
            return await tryDecodeBuffer(cleaned, ctx, !ctx);
          } catch {}
          try {
            return await tryDecodeBuffer(bytes.slice(meta.start, meta.end).buffer, null, !!ctx);
          } catch {}
        }
        if (meta.xingFrame && meta.secondOffset > meta.start) {
          try {
            return await tryDecodeBuffer(
              bytes.slice(meta.secondOffset, meta.end).buffer,
              ctx,
              !ctx
            );
          } catch {}
        }
        // Stage 4: WebCodecs AudioDecoder frame-by-frame MP3 fallback.
        try {
          const decoded = await decodeViaWebCodecsMp3(bytes, meta, ctx);
          if (decoded && decoded.length > 0) return decoded;
        } catch {}
      }
      const detail =
        firstError && firstError.message
          ? firstError.message
          : String(firstError || "decode failed");
      throw new Error("MP3 could not be decoded (" + detail + ").");
    }

    throw firstError || new Error("Audio could not be decoded.");
  }

  const __XenAudioDecode = Object.freeze({
    decode: decodeAudio,
    preflightBytes,
    decodeBudgetBytes,
    stripMp3Metadata,
    parseMpegFrameHeader,
    parseMpegFrames,
    looksLikeMp3
  });

  if (typeof globalThis !== "undefined") {
    globalThis.__XenFFT = __XenFFT;
    globalThis.__XenWav = __XenWav;
    globalThis.__XenWorker = __XenWorker;
    globalThis.__XenCurves = __XenCurves;
    globalThis.__XenIDB = __XenIDB;
    globalThis.__XenAudioDecode = __XenAudioDecode;
  } else {
    root.__XenFFT = __XenFFT;
    root.__XenWav = __XenWav;
    root.__XenWorker = __XenWorker;
    root.__XenCurves = __XenCurves;
    root.__XenIDB = __XenIDB;
    root.__XenAudioDecode = __XenAudioDecode;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { __XenFFT, __XenWav, __XenWorker, __XenCurves, __XenIDB, __XenAudioDecode };
  }
})(typeof globalThis !== "undefined" ? globalThis : self);
