/* CORE-ABI-01 / WASM-01: Browser & Worker bridge to the unified C++20 XenSonar core (xensonar_core.wasm).
 * Cold by default: zero network requests or WASM instantiation on startup; callers explicitly load() or
 * attachModule() when a compiled xensonar_core.mjs/wasm bundle is present, falling back cleanly to JS otherwise. */
((root) => {
  'use strict';
  if (root.__XenCoreWasm) return;

  const XG_OK = 0;
  const XG_STRETCH_STN = 1;
  const XG_STRETCH_FORMANT = 2;
  const XG_STRETCH_TRANSIENTS = 4;

  let mod = null;
  let loadingPromise = null;

  function assertHeap(m) {
    const buf = (m && (m.HEAPU8?.buffer || m.wasmMemory?.buffer || m.memory?.buffer)) || null;
    if (!buf) throw new Error('XenCoreWasm module lacks linear memory');
    return buf;
  }

  function validateModule(m) {
    if (!m || typeof m._xg_api_version !== 'function' || typeof m._xg_wasm_alloc !== 'function' || typeof m._xg_wasm_free !== 'function') {
      throw new Error('Invalid XenCoreWasm module: missing required C ABI exports');
    }
    const ver = m._xg_api_version() >>> 0;
    if (ver !== 1) throw new Error(`Unsupported XenCoreWasm ABI version: ${ver}`);
    assertHeap(m);
    return m;
  }

  function attachModule(instance) {
    mod = validateModule(instance);
    return getInfo();
  }

  function detachModule() {
    mod = null;
    loadingPromise = null;
  }

  /** @param {string | (() => Promise<any>)} [factoryOrUrl] */
  async function load(factoryOrUrl = './wasm/xensonar_core.mjs') {
    if (mod) return getInfo();
    if (loadingPromise) return loadingPromise;
    loadingPromise = (async () => {
      /** @type {any} */
      let factory = factoryOrUrl;
      if (typeof factory === 'string') {
        const imported = await import(/* @vite-ignore */ factory);
        factory = imported.default || imported.createXenSonarCoreWasm;
      }
      if (typeof factory !== 'function') throw new Error('XenCoreWasm factory must be a function or module URL');
      const instance = await factory();
      return attachModule(instance);
    })().catch((err) => {
      loadingPromise = null;
      throw err;
    });
    return loadingPromise;
  }

  function getInfo() {
    if (!mod) return { ready: false, abiVersion: 0, capabilities: 0, nativeWorklets: 0 };
    return {
      ready: true,
      abiVersion: mod._xg_api_version() >>> 0,
      capabilities: typeof mod._xg_engine_capabilities === 'function' ? (mod._xg_engine_capabilities() >>> 0) : 0,
      nativeWorklets: typeof mod._xg_native_worklet_count === 'function' ? (mod._xg_native_worklet_count() >>> 0) : 0,
    };
  }

  function stretchHybrid(channels, sampleRate, opts = {}) {
    if (!mod || typeof mod._xg_wasm_stretch_flat !== 'function') return null;
    if (!Array.isArray(channels) || !channels.length) return null;
    const nCh = Math.min(8, channels.length);
    const nFr = channels[0]?.length | 0;
    if (nFr <= 0) return null;

    const inBytes = nCh * nFr * 4;
    const inPtr = mod._xg_wasm_alloc(inBytes);
    const outPtrSlot = mod._xg_wasm_alloc(4);
    const outFramesSlot = mod._xg_wasm_alloc(4);
    let outPtr = 0;
    try {
      if (!inPtr || !outPtrSlot || !outFramesSlot) return null;
      let f32 = new Float32Array(assertHeap(mod), inPtr, nCh * nFr);
      for (let c = 0; c < nCh; c++) f32.set(channels[c].subarray(0, nFr), c * nFr);

      let flags = 0;
      if (opts.stn !== false) flags |= XG_STRETCH_STN;
      if (opts.formant) flags |= XG_STRETCH_FORMANT;
      if (opts.transients !== false) flags |= XG_STRETCH_TRANSIENTS;

      const rc = mod._xg_wasm_stretch_flat(
        inPtr, nCh, nFr,
        Number(sampleRate) || 48000,
        Number(opts.time ?? 1.0),
        Number(opts.pitch ?? 1.0),
        Number(opts.sensitivity ?? 1.0),
        flags,
        outPtrSlot,
        outFramesSlot
      );
      if (rc !== XG_OK) return null;

      const dv = new DataView(assertHeap(mod));
      outPtr = dv.getUint32(outPtrSlot, true);
      const outFrames = dv.getUint32(outFramesSlot, true);
      if (!outPtr || !outFrames) return null;

      const src = new Float32Array(assertHeap(mod), outPtr, nCh * outFrames);
      const out = [];
      for (let c = 0; c < nCh; c++) {
        out.push(src.slice(c * outFrames, (c + 1) * outFrames));
      }
      return { channels: out, frames: outFrames, engine: 'wasm-core' };
    } finally {
      if (outPtr) mod._xg_wasm_free(outPtr);
      if (outFramesSlot) mod._xg_wasm_free(outFramesSlot);
      if (outPtrSlot) mod._xg_wasm_free(outPtrSlot);
      if (inPtr) mod._xg_wasm_free(inPtr);
    }
  }

  function createPsyLab(sampleRate = 48000, enableFxIn = false) {
    if (!mod || typeof mod._xg_psylab_create !== 'function') return null;
    const handle = mod._xg_psylab_create(Number(sampleRate) || 48000, enableFxIn ? 1 : 0);
    if (!handle) return null;
    let alive = true;
    return {
      setParam(index, value) {
        if (!alive) return;
        mod._xg_psylab_set_param(handle, index >>> 0, Number(value));
      },
      getParam(index) {
        return alive ? mod._xg_psylab_get_param(handle, index >>> 0) : 0;
      },
      noteOnHz(noteId, hz, velocity = 1.0) {
        if (!alive) return;
        mod._xg_psylab_note_on_hz(handle, noteId | 0, Number(hz), Number(velocity));
      },
      noteOff(noteId, fast = false) {
        if (!alive) return;
        mod._xg_psylab_note_off(handle, noteId | 0, fast ? 1 : 0);
      },
      noteBendHz(noteId, hz) {
        if (!alive) return;
        mod._xg_psylab_note_bend_hz(handle, noteId | 0, Number(hz));
      },
      processStereo(outL, outR) {
        if (!alive || !outL || !outL.length) return;
        const n = outL.length | 0;
        const pL = mod._xg_wasm_alloc(n * 4);
        const pR = outR ? mod._xg_wasm_alloc(n * 4) : 0;
        try {
          if (!pL) return;
          mod._xg_psylab_process_stereo(handle, 0, 0, pL, pR, n >>> 0);
          const buf = assertHeap(mod);
          outL.set(new Float32Array(buf, pL, n));
          if (outR && pR) outR.set(new Float32Array(buf, pR, n));
        } finally {
          if (pR) mod._xg_wasm_free(pR);
          if (pL) mod._xg_wasm_free(pL);
        }
      },
      destroy() {
        if (!alive) return;
        alive = false;
        mod._xg_psylab_destroy(handle);
      }
    };
  }

  function createMyzel(sampleRate = 48000) {
    if (!mod || typeof mod._xg_myzel_create !== 'function') return null;
    const handle = mod._xg_myzel_create(Number(sampleRate) || 48000);
    if (!handle) return null;
    let alive = true;
    return {
      setParam(index, value) {
        if (!alive) return;
        mod._xg_myzel_set_param(handle, index >>> 0, Number(value));
      },
      getParam(index) {
        return alive ? mod._xg_myzel_get_param(handle, index >>> 0) : 0;
      },
      setStage(slot, kindIndex, strength = 0.35, x = 0.5, y = 0.5) {
        if (!alive) return;
        mod._xg_myzel_set_stage(handle, slot >>> 0, kindIndex | 0, Number(strength), Number(x), Number(y));
      },
      noteOnHz(hz, velocity = 0.8) {
        if (!alive) return;
        mod._xg_myzel_note_on_hz(handle, Number(hz), Number(velocity));
      },
      noteBendHz(hz) {
        if (!alive) return;
        mod._xg_myzel_note_bend_hz(handle, Number(hz));
      },
      noteOff() {
        if (!alive) return;
        mod._xg_myzel_note_off(handle);
      },
      processStereo(outL, outR) {
        if (!alive || !outL || !outL.length) return;
        const n = outL.length | 0;
        const pL = mod._xg_wasm_alloc(n * 4);
        const pR = outR ? mod._xg_wasm_alloc(n * 4) : 0;
        try {
          if (!pL) return;
          mod._xg_myzel_process_stereo(handle, pL, pR, n >>> 0);
          const buf = assertHeap(mod);
          outL.set(new Float32Array(buf, pL, n));
          if (outR && pR) outR.set(new Float32Array(buf, pR, n));
        } finally {
          if (pR) mod._xg_wasm_free(pR);
          if (pL) mod._xg_wasm_free(pL);
        }
      },
      destroy() {
        if (!alive) return;
        alive = false;
        mod._xg_myzel_destroy(handle);
      }
    };
  }

  root.__XenCoreWasm = Object.freeze({
    isReady: () => mod !== null,
    info: getInfo,
    load,
    attachModule,
    detachModule,
    stretchHybrid,
    createPsyLab,
    createMyzel,
  });
})(typeof globalThis !== 'undefined' ? globalThis : self);
