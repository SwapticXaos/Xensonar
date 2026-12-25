"use strict";
(() => {
  // src/features/xensonar/browserImplant/protocol/tonePlanRecord.ts
  var TONE_PLAN_PROTOCOL_VERSION = 1;
  var TONE_PLAN_KIND = 1;
  var TONE_PLAN_WORDS = 64;
  var TONE_PLAN_BYTES = TONE_PLAN_WORDS * 4;
  var TONE_PLAN_MAX_TONES = 8;
  var TP = {
    META: 0,
    TOKEN: 1,
    EPOCH: 2,
    FRAME_LO: 3,
    FRAME_HI: 4,
    TONE_COUNT: 5,
    EVENT_ID: 6,
    RESERVED: 7,
    TONES: 8
  };
  var TONE_WORDS = 7;
  var TD = {
    FREQ_HZ: 0,
    GAIN: 1,
    CUTOFF_HZ: 2,
    RESONANCE: 3,
    DELAY_FRAMES: 4,
    DURATION_FRAMES: 5,
    WAVEFORM: 6
  };
  function validateTonePlanRecord(words) {
    if (words.length !== TONE_PLAN_WORDS) return false;
    const meta = words[TP.META] >>> 0;
    if ((meta & 255) !== TONE_PLAN_KIND) return false;
    if ((meta >>> 8 & 255) !== TONE_PLAN_PROTOCOL_VERSION) return false;
    const n = words[TP.TONE_COUNT] >>> 0;
    return n >= 1 && n <= TONE_PLAN_MAX_TONES;
  }

  // src/features/xensonar/browserImplant/protocol/entrophonVoiceRecord.ts
  var ENTROPHON_PLAN_PROTOCOL_VERSION = 1;
  var ENTROPHON_PLAN_KIND = 2;
  var ENTROPHON_PLAN_WORDS = TONE_PLAN_WORDS;
  var ENTROPHON_BASE_MAX = 6;
  var ENTROPHON_COLOR_MAX = 3;
  var ENTROPHON_AUX_MAX = 6;
  var ENTROPHON_DELAY_MAX_FRAMES = 16384;
  var EP = {
    META: 0,
    TOKEN: 1,
    EPOCH: 2,
    FRAME_LO: 3,
    FRAME_HI: 4,
    BASE_COUNT: 5,
    COLOR_COUNT: 6,
    FLAGS: 7,
    BASE_FREQS: 8,
    COLOR_FREQS: 14,
    COLOR_GAINS: 17,
    PEAK_GAIN: 20,
    SUSTAIN_GAIN: 21,
    ATTACK_FRAMES: 22,
    DECAY_FRAMES: 23,
    RELEASE_START_FRAMES: 24,
    RELEASE_FRAMES: 25,
    STOP_AFTER_FRAMES: 26,
    PITCH_BEND_MUL: 27,
    PITCH_BEND_FRAMES: 28,
    FILTER_START_HZ: 29,
    FILTER_PEAK_HZ: 30,
    FILTER_END_HZ: 31,
    FILTER_ATTACK_FRAMES: 32,
    FILTER_DECAY_FRAMES: 33,
    FILTER_Q: 34,
    PRE_DRIVE_GAIN: 35,
    DRIVE_AMOUNT: 36,
    BODY_FREQ_HZ: 37,
    BODY_Q: 38,
    BODY_GAIN: 39,
    DELAY_FRAMES: 40,
    DELAY_WET_GAIN: 41,
    DELAY_FEEDBACK: 42,
    NORMALIZATION_GAIN: 43,
    AUX_ROUTE_MASK: 44,
    EVENT_ID: 45
  };
  function validateEntrophonPlanRecord(words) {
    if (words.length !== ENTROPHON_PLAN_WORDS) return false;
    const meta = words[EP.META] >>> 0;
    if ((meta & 255) !== ENTROPHON_PLAN_KIND || (meta >>> 8 & 255) !== ENTROPHON_PLAN_PROTOCOL_VERSION) return false;
    const baseCount = words[EP.BASE_COUNT] >>> 0, colorCount = words[EP.COLOR_COUNT] >>> 0;
    if (baseCount < 1 || baseCount > ENTROPHON_BASE_MAX || colorCount > ENTROPHON_COLOR_MAX) return false;
    const flags = words[EP.FLAGS] >>> 0;
    if ((flags & 255) > 3 || (flags >>> 8 & 255) > 3 || (words[EP.AUX_ROUTE_MASK] & ~63) !== 0) return false;
    const f32 = new Float32Array(words.buffer, words.byteOffset, words.length);
    for (let i = 0; i < baseCount; i++) if (!Number.isFinite(f32[EP.BASE_FREQS + i]) || f32[EP.BASE_FREQS + i] <= 0) return false;
    for (let i = 0; i < colorCount; i++) if (!Number.isFinite(f32[EP.COLOR_FREQS + i]) || f32[EP.COLOR_FREQS + i] <= 0 || !Number.isFinite(f32[EP.COLOR_GAINS + i])) return false;
    const requiredFinite = [EP.PEAK_GAIN, EP.SUSTAIN_GAIN, EP.PITCH_BEND_MUL, EP.FILTER_START_HZ, EP.FILTER_PEAK_HZ, EP.FILTER_END_HZ, EP.FILTER_Q, EP.PRE_DRIVE_GAIN, EP.DRIVE_AMOUNT, EP.BODY_FREQ_HZ, EP.BODY_Q, EP.BODY_GAIN, EP.DELAY_WET_GAIN, EP.DELAY_FEEDBACK, EP.NORMALIZATION_GAIN];
    if (requiredFinite.some((i) => !Number.isFinite(f32[i]))) return false;
    if (f32[EP.PEAK_GAIN] <= 0 || f32[EP.PITCH_BEND_MUL] <= 0 || f32[EP.FILTER_START_HZ] <= 0 || f32[EP.FILTER_Q] <= 0 || f32[EP.BODY_FREQ_HZ] <= 0 || f32[EP.BODY_Q] <= 0 || f32[EP.NORMALIZATION_GAIN] <= 0) return false;
    if (words[EP.ATTACK_FRAMES] >>> 0 < 1 || words[EP.RELEASE_FRAMES] >>> 0 < 1 || words[EP.STOP_AFTER_FRAMES] >>> 0 < 2) return false;
    if (words[EP.RELEASE_START_FRAMES] >>> 0 >= words[EP.STOP_AFTER_FRAMES] >>> 0) return false;
    if (words[EP.DELAY_FRAMES] >>> 0 >= ENTROPHON_DELAY_MAX_FRAMES) return false;
    return true;
  }

  // src/features/xensonar/browserImplant/protocol/browserC11Record.ts
  var BROWSER_C11_RECORD_WORDS = TONE_PLAN_WORDS;
  var BROWSER_C11_RECORD_BYTES = TONE_PLAN_BYTES;
  function validateBrowserC11Record(words) {
    if (words.length !== BROWSER_C11_RECORD_WORDS) return false;
    const kind = words[0] & 255;
    if (kind === TONE_PLAN_KIND) return validateTonePlanRecord(words);
    if (kind === ENTROPHON_PLAN_KIND) return validateEntrophonPlanRecord(words);
    return false;
  }

  // src/features/xensonar/browserImplant/vendor/ringbuf.js/ringbuf.ts
  var RingBuffer = class {
    /** Allocate the SharedArrayBuffer for a RingBuffer, based on the type and
     * capacity required
     * @param capacity The number of elements the ring buffer will be
     * able to hold.
     * @param type A typed array constructor, the type that this ring
     * buffer will hold.
     * @return A SharedArrayBuffer of the right size.
     */
    static getStorageForCapacity(capacity, type) {
      if (!type.BYTES_PER_ELEMENT) {
        throw TypeError("Pass in an ArrayBuffer subclass");
      }
      const bytes = 8 + (capacity + 1) * type.BYTES_PER_ELEMENT;
      return new SharedArrayBuffer(bytes);
    }
    _type;
    _capacity;
    buf;
    write_ptr;
    read_ptr;
    storage;
    /**
     * @param sab A SharedArrayBuffer obtained by calling
     * {@link RingBuffer.getStorageForCapacity}.
     * @param type A typed array constructor, the type that this ring
     * buffer will hold.
     */
    constructor(sab, type) {
      if (type.BYTES_PER_ELEMENT === void 0) {
        throw TypeError("Pass a concrete typed array class as second argument");
      }
      this._type = type;
      this._capacity = (sab.byteLength - 8) / type.BYTES_PER_ELEMENT;
      this.buf = sab;
      this.write_ptr = new Uint32Array(this.buf, 0, 1);
      this.read_ptr = new Uint32Array(this.buf, 4, 1);
      this.storage = new type(this.buf, 8, this._capacity);
    }
    /**
     * @return the type of the underlying ArrayBuffer for this RingBuffer. This
     * allows implementing crude type checking.
     */
    type() {
      return this._type.name;
    }
    /**
     * Push elements to the ring buffer.
     * @param elements A typed array of the same type as passed in the ctor, to be written to the queue.
     * @param length If passed, the maximum number of elements to push.
     * If not passed, all elements in the input array are pushed.
     * @param offset If passed, a starting index in elements from which
     * the elements are read. If not passed, elements are read from index 0.
     * @return the number of elements written to the queue.
     */
    push(elements, length, offset = 0) {
      const rd = Atomics.load(this.read_ptr, 0);
      const wr = Atomics.load(this.write_ptr, 0);
      if ((wr + 1) % this._storage_capacity() === rd) {
        return 0;
      }
      const len = length !== void 0 ? length : elements.length;
      const to_write = Math.min(this._available_write(rd, wr), len);
      const first_part = Math.min(this._storage_capacity() - wr, to_write);
      const second_part = to_write - first_part;
      this._copy(elements, offset, this.storage, wr, first_part);
      this._copy(elements, offset + first_part, this.storage, 0, second_part);
      Atomics.store(
        this.write_ptr,
        0,
        (wr + to_write) % this._storage_capacity()
      );
      return to_write;
    }
    /**
     * Write bytes to the ring buffer using callbacks. This create wrapper
     * objects and can GC, so it's best to no use this variant from a real-time
     * thread such as an AudioWorklerProcessor `process` method.
     * The callback is passed two typed arrays of the same type, to be filled.
     * This allows skipping copies if the API that produces the data writes is
     * passed arrays to write to, such as `AudioData.copyTo`.
     * @param amount The maximum number of elements to write to the ring
     * buffer. If amount is more than the number of slots available for writing,
     * then the number of slots available for writing will be made available: no
     * overwriting of elements can happen.
     * @param cb A callback with two parameters, that are two typed
     * array of the correct type, in which the data need to be copied. If the
     * callback doesn't return anything, it is assumed all the elements
     * have been written to. Otherwise, it is assumed that the returned number is
     * the number of elements that have been written to, and those elements have
     * been written started at the beginning of the requested buffer space.
     *
     * @return The number of elements written to the queue.
     */
    writeCallback(amount, cb) {
      const rd = Atomics.load(this.read_ptr, 0);
      const wr = Atomics.load(this.write_ptr, 0);
      if ((wr + 1) % this._storage_capacity() === rd) {
        return 0;
      }
      const to_write = Math.min(this._available_write(rd, wr), amount);
      const first_part = Math.min(this._storage_capacity() - wr, to_write);
      const second_part = to_write - first_part;
      const first_part_buf = new this._type(
        this.storage.buffer,
        8 + wr * this.storage.BYTES_PER_ELEMENT,
        first_part
      );
      const second_part_buf = new this._type(
        this.storage.buffer,
        8 + 0,
        second_part
      );
      const written = cb(first_part_buf, second_part_buf) || to_write;
      Atomics.store(this.write_ptr, 0, (wr + written) % this._storage_capacity());
      return written;
    }
    /**
     * Write bytes to the ring buffer using a callback.
     *
     * This allows skipping copies if the API that produces the data writes is
     * passed arrays to write to, such as `AudioData.copyTo`.
     *
     * @param amount The maximum number of elements to write to the ring
     * buffer. If amount is more than the number of slots available for writing,
     * then the number of slots available for writing will be made available: no
     * overwriting of elements can happen.
     * @param cb A callback with five parameters:
     *
     * (1) The internal storage of the ring buffer as a typed array
     * (2) An offset to start writing from
     * (3) A number of elements to write at this offset
     * (4) Another offset to start writing from
     * (5) A number of elements to write at this second offset
     *
     * If the callback doesn't return anything, it is assumed all the elements
     * have been written to. Otherwise, it is assumed that the returned number is
     * the number of elements that have been written to, and those elements have
     * been written started at the beginning of the requested buffer space.
     * @return The number of elements written to the queue.
     */
    writeCallbackWithOffset(amount, cb) {
      const rd = Atomics.load(this.read_ptr, 0);
      const wr = Atomics.load(this.write_ptr, 0);
      if ((wr + 1) % this._storage_capacity() === rd) {
        return 0;
      }
      const to_write = Math.min(this._available_write(rd, wr), amount);
      const first_part = Math.min(this._storage_capacity() - wr, to_write);
      const second_part = to_write - first_part;
      const written = cb(this.storage, wr, first_part, 0, second_part) || to_write;
      Atomics.store(this.write_ptr, 0, (wr + written) % this._storage_capacity());
      return written;
    }
    /**
     * Read up to `elements.length` elements from the ring buffer. `elements` is a typed
     * array of the same type as passed in the ctor.
     * Returns the number of elements read from the queue, they are placed at the
     * beginning of the array passed as parameter.
     * @param elements An array in which the elements read from the
     * queue will be written, starting at the beginning of the array.
     * @param length If passed, the maximum number of elements to pop. If
     * not passed, up to elements.length are popped.
     * @param offset If passed, an index in elements in which the data is
     * written to. `elements.length - offset` must be greater or equal to
     * `length`.
     * @return The number of elements read from the queue.
     */
    pop(elements, length, offset = 0) {
      const rd = Atomics.load(this.read_ptr, 0);
      const wr = Atomics.load(this.write_ptr, 0);
      if (wr === rd) {
        return 0;
      }
      const len = length !== void 0 ? length : elements.length;
      const to_read = Math.min(this._available_read(rd, wr), len);
      const first_part = Math.min(this._storage_capacity() - rd, to_read);
      const second_part = to_read - first_part;
      this._copy(this.storage, rd, elements, offset, first_part);
      this._copy(this.storage, 0, elements, offset + first_part, second_part);
      Atomics.store(this.read_ptr, 0, (rd + to_read) % this._storage_capacity());
      return to_read;
    }
    /**
     * @return True if the ring buffer is empty false otherwise. This can be late
     * on the reader side: it can return true even if something has just been
     * pushed.
     */
    empty() {
      const rd = Atomics.load(this.read_ptr, 0);
      const wr = Atomics.load(this.write_ptr, 0);
      return wr === rd;
    }
    /**
     * @return True if the ring buffer is full, false otherwise. This can be late
     * on the write side: it can return true when something has just been popped.
     */
    full() {
      const rd = Atomics.load(this.read_ptr, 0);
      const wr = Atomics.load(this.write_ptr, 0);
      return (wr + 1) % this._storage_capacity() === rd;
    }
    /**
     * @return The usable capacity for the ring buffer: the number of elements
     * that can be stored.
     */
    capacity() {
      return this._capacity - 1;
    }
    /**
     * @return The number of elements available for reading. This can be late, and
     * report less elements that is actually in the queue, when something has just
     * been enqueued.
     */
    availableRead() {
      const rd = Atomics.load(this.read_ptr, 0);
      const wr = Atomics.load(this.write_ptr, 0);
      return this._available_read(rd, wr);
    }
    /**
     * Compatibility alias for availableRead().
     *
     * @return The number of elements available for reading. This can be late, and
     * report less elements that is actually in the queue, when something has just
     * been enqueued.
     *
     * @deprecated
     */
    available_read() {
      return this.availableRead();
    }
    /**
     * @return The number of elements available for writing. This can be late, and
     * report less elements that is actually available for writing, when something
     * has just been dequeued.
     */
    availableWrite() {
      const rd = Atomics.load(this.read_ptr, 0);
      const wr = Atomics.load(this.write_ptr, 0);
      return this._available_write(rd, wr);
    }
    /**
     * Compatibility alias for availableWrite.
     *
     * @return The number of elements available for writing. This can be late, and
     * report less elements that is actually available for writing, when something
     * has just been dequeued.
     *
     * @deprecated
     */
    available_write() {
      return this.availableWrite();
    }
    // private methods //
    /**
     * @return Number of elements available for reading, given a read and write
     * pointer.
     * @private
     */
    _available_read(rd, wr) {
      return (wr + this._storage_capacity() - rd) % this._storage_capacity();
    }
    /**
     * @return Number of elements available from writing, given a read and write
     * pointer.
     * @private
     */
    _available_write(rd, wr) {
      return this.capacity() - this._available_read(rd, wr);
    }
    /**
     * @return The size of the storage for elements not accounting the space for
     * the index, counting the empty slot.
     * @private
     */
    _storage_capacity() {
      return this._capacity;
    }
    /**
     * Copy `size` elements from `input`, starting at offset `offset_input`, to
     * `output`, starting at offset `offset_output`.
     * @param input The array to copy from
     * @param offset_input The index at which to start the copy
     * @param output The array to copy to
     * @param offset_output The index at which to start copying the elements to
     * @param size The number of elements to copy
     * @private
     */
    _copy(input, offset_input, output, offset_output, size) {
      if (!size) {
        return;
      }
      if (offset_input === 0 && offset_output + input.length <= this._storage_capacity() && input.length === size) {
        output.set(input, offset_output);
        return;
      }
      let i = 0;
      const unrollFactor = 16;
      for (; i <= size - unrollFactor; i += unrollFactor) {
        output[offset_output + i] = input[offset_input + i];
        output[offset_output + i + 1] = input[offset_input + i + 1];
        output[offset_output + i + 2] = input[offset_input + i + 2];
        output[offset_output + i + 3] = input[offset_input + i + 3];
        output[offset_output + i + 4] = input[offset_input + i + 4];
        output[offset_output + i + 5] = input[offset_input + i + 5];
        output[offset_output + i + 6] = input[offset_input + i + 6];
        output[offset_output + i + 7] = input[offset_input + i + 7];
        output[offset_output + i + 8] = input[offset_input + i + 8];
        output[offset_output + i + 9] = input[offset_input + i + 9];
        output[offset_output + i + 10] = input[offset_input + i + 10];
        output[offset_output + i + 11] = input[offset_input + i + 11];
        output[offset_output + i + 12] = input[offset_input + i + 12];
        output[offset_output + i + 13] = input[offset_input + i + 13];
        output[offset_output + i + 14] = input[offset_input + i + 14];
        output[offset_output + i + 15] = input[offset_input + i + 15];
      }
      for (; i < size; i++) {
        output[offset_output + i] = input[offset_input + i];
      }
    }
  };

  // src/features/xensonar/browserImplant/transport/fixedRecordQueue.ts
  var FixedRecordReader = class {
    constructor(ring, wordsPerRecord) {
      this.ring = ring;
      this.wordsPerRecord = wordsPerRecord;
      if (ring.type() !== "Uint32Array") throw new TypeError("Uint32Array ring required");
    }
    tryPop(target) {
      if (target.length < this.wordsPerRecord) throw new RangeError("target too small");
      if (this.ring.availableRead() < this.wordsPerRecord) return false;
      return this.ring.pop(target, this.wordsPerRecord) === this.wordsPerRecord;
    }
  };

  // src/features/xensonar/browserImplant/transport/ringbufTonePlan.ts
  var RingbufTonePlanReader = class {
    reader;
    scratch = new Uint32Array(TONE_PLAN_WORDS);
    constructor(sab) {
      this.reader = new FixedRecordReader(new RingBuffer(sab, Uint32Array), TONE_PLAN_WORDS);
    }
    tryPop() {
      return this.reader.tryPop(this.scratch) ? this.scratch : null;
    }
  };

  // src/features/xensonar/browserImplant/worklet/realKernelBridge.ts
  function imports() {
    return { env: { exp: Math.exp, cos: Math.cos, sin: Math.sin, pow: Math.pow } };
  }
  async function instantiate(payload) {
    let instance;
    if (payload.compiledModule instanceof WebAssembly.Module) instance = new WebAssembly.Instance(payload.compiledModule, imports());
    else if (payload.wasmBytes instanceof ArrayBuffer) instance = new WebAssembly.Instance(await WebAssembly.compile(payload.wasmBytes), imports());
    else throw new Error("INIT requires compiledModule or wasmBytes");
    return instance.exports;
  }
  async function createRealKernelBridge(payload, sampleRate2) {
    const ex = await instantiate(payload);
    const profile = Number(payload.profile) >>> 0;
    const rc = typeof ex.xen_wasm_init_profile === "function" ? ex.xen_wasm_init_profile(Math.round(sampleRate2), profile) : profile === 0 ? ex.xen_wasm_init(Math.round(sampleRate2)) : -1;
    if (rc !== 0) throw new Error(`xen_wasm_init_profile failed: ${rc}`);
    const maxRenderFrames = ex.xen_wasm_max_render_frames() >>> 0;
    const recordPtr = ex.xen_wasm_record_scratch_ptr() >>> 0;
    const leftPtr = ex.xen_wasm_output_l_ptr() >>> 0;
    const rightPtr = ex.xen_wasm_output_r_ptr() >>> 0;
    const auxPtrs = Array.from({ length: ENTROPHON_AUX_MAX }, (_, route) => ex.xen_wasm_output_aux_ptr(route) >>> 0);
    if (!maxRenderFrames || auxPtrs.some((ptr) => !ptr)) throw new Error("invalid C11 output buffers");
    let memBuffer = ex.memory.buffer;
    let recordScratch = new Uint32Array(memBuffer, recordPtr, BROWSER_C11_RECORD_WORDS);
    let outL = new Float32Array(memBuffer, leftPtr, maxRenderFrames);
    let outR = new Float32Array(memBuffer, rightPtr, maxRenderFrames);
    let aux = auxPtrs.map((ptr) => new Float32Array(memBuffer, ptr, maxRenderFrames));
    const refreshViews = () => {
      if (ex.memory.buffer === memBuffer) return;
      memBuffer = ex.memory.buffer;
      recordScratch = new Uint32Array(memBuffer, recordPtr, BROWSER_C11_RECORD_WORDS);
      outL = new Float32Array(memBuffer, leftPtr, maxRenderFrames);
      outR = new Float32Array(memBuffer, rightPtr, maxRenderFrames);
      aux = auxPtrs.map((ptr) => new Float32Array(memBuffer, ptr, maxRenderFrames));
    };
    const submit = (record) => {
      if (record.length !== BROWSER_C11_RECORD_WORDS) return -1;
      refreshViews();
      recordScratch.set(record);
      return ex.xen_wasm_submit_record(recordPtr, BROWSER_C11_RECORD_WORDS) | 0;
    };
    let renderedFrames = 0;
    return {
      memory: ex.memory,
      maxRenderFrames,
      get epoch() {
        return ex.xen_wasm_epoch() >>> 0;
      },
      get renderedFrames() {
        return renderedFrames;
      },
      submitRecord: submit,
      submitTonePlan: submit,
      panic() {
        return ex.xen_wasm_panic() >>> 0;
      },
      render(frames) {
        if (frames < 1 || frames > maxRenderFrames) throw new RangeError("render frames");
        const r = ex.xen_wasm_render(frames) | 0;
        if (r !== 0) throw new Error(`xen_wasm_render failed: ${r}`);
        renderedFrames += frames;
        refreshViews();
      },
      outputLeft() {
        refreshViews();
        return outL;
      },
      outputRight() {
        refreshViews();
        return outR;
      },
      outputAux(route) {
        refreshViews();
        if (!Number.isInteger(route) || route < 0 || route >= aux.length) throw new RangeError("aux route");
        return aux[route];
      },
      destroy() {
        ex.xen_wasm_destroy();
      }
    };
  }

  // src/features/xensonar/browserImplant/protocol/renderAdmission.ts
  var DIRECT_RENDER_UNITS = 128;
  var ENTROPHON_RENDER_UNITS = 256;
  var RESERVATION_CAPACITY = 64;
  var MAX_RECORDS_PER_QUANTUM = 16;
  function renderUnitLimit(profile, sampleRate2) {
    return Math.max(1, Math.floor((profile === 1 ? ENTROPHON_RENDER_UNITS : DIRECT_RENDER_UNITS) * 48e3 / sampleRate2));
  }
  function recordRenderUnits(words) {
    if ((words[0] & 255) === 1) return words[TP.TONE_COUNT] * 2;
    return 6 + 2 * (words[EP.BASE_COUNT] + words[EP.COLOR_COUNT]) + (words[EP.DELAY_FRAMES] ? 4 : 0);
  }
  function recordVoiceCount(words) {
    return (words[0] & 255) === 1 ? words[TP.TONE_COUNT] : 1;
  }
  function recordDuration(words) {
    if ((words[0] & 255) === 2) return words[EP.STOP_AFTER_FRAMES];
    let end = 0;
    for (let i = 0; i < words[TP.TONE_COUNT]; i++) {
      const base = TP.TONES + i * TONE_WORDS;
      end = Math.max(end, words[base + TD.DELAY_FRAMES] + words[base + TD.DURATION_FRAMES]);
    }
    return end;
  }
  var RenderReservations = class {
    constructor(unitLimit, voiceLimit) {
      this.unitLimit = unitLimit;
      this.voiceLimit = voiceLimit;
    }
    tokens = new Uint32Array(RESERVATION_CAPACITY);
    units = new Uint32Array(RESERVATION_CAPACITY);
    voices = new Uint32Array(RESERVATION_CAPACITY);
    frames = new Float64Array(RESERVATION_CAPACITY);
    ends = new Float64Array(RESERVATION_CAPACITY);
    states = new Uint8Array(RESERVATION_CAPACITY);
    usedUnits = 0;
    usedVoices = 0;
    count = 0;
    find(token) {
      for (let i = 0; i < RESERVATION_CAPACITY; i++) if (this.states[i] && this.tokens[i] === token) return i;
      return -1;
    }
    fits(units, voices) {
      return Number.isInteger(units) && units > 0 && Number.isInteger(voices) && voices > 0 && this.count < RESERVATION_CAPACITY && this.usedUnits + units <= this.unitLimit && this.usedVoices + voices <= this.voiceLimit;
    }
    reserve(token, units, voices, frame, end = Infinity) {
      if (!token || this.find(token) >= 0 || !this.fits(units, voices)) return -1;
      for (let i = 0; i < RESERVATION_CAPACITY; i++) if (!this.states[i]) {
        this.states[i] = 1;
        this.tokens[i] = token;
        this.units[i] = units;
        this.voices[i] = voices;
        this.frames[i] = frame;
        this.ends[i] = end;
        this.usedUnits += units;
        this.usedVoices += voices;
        this.count++;
        return i;
      }
      return -1;
    }
    reduce(slot, units, voices) {
      if (!this.states[slot] || units > this.units[slot] || voices > this.voices[slot]) return false;
      this.usedUnits -= this.units[slot] - units;
      this.usedVoices -= this.voices[slot] - voices;
      this.units[slot] = units;
      this.voices[slot] = voices;
      return true;
    }
    release(slot) {
      if (slot < 0 || !this.states[slot]) return;
      this.usedUnits -= this.units[slot];
      this.usedVoices -= this.voices[slot];
      this.count--;
      this.states[slot] = 0;
    }
    clear() {
      this.states.fill(0);
      this.usedUnits = 0;
      this.usedVoices = 0;
      this.count = 0;
    }
  };

  // src/features/xensonar/browserImplant/worklet/processor.ts
  var MAX_RECORDS_PER_CALLBACK = MAX_RECORDS_PER_QUANTUM;
  var PORT_CAPACITY = 32;
  var INACTIVE = -10;
  var STALE = -3;
  var BAD_RECORD = -1;
  var OLD_EPOCH = -4;
  var INGRESS_FULL = -2;
  var XensonarC11Processor = class extends AudioWorkletProcessor {
    bridge = null;
    ring = null;
    ready = false;
    muted = true;
    initializing = false;
    stopped = false;
    profile = 0;
    reservations = null;
    lastContextEnd = null;
    portQueue = Array(PORT_CAPACITY).fill(null);
    portRead = 0;
    portWrite = 0;
    portCount = 0;
    constructor(options) {
      super(options);
      const sab = options.processorOptions?.tonePlanSAB;
      if (typeof SharedArrayBuffer !== "undefined" && sab instanceof SharedArrayBuffer) this.ring = new RingbufTonePlanReader(sab);
      this.port.onmessage = (ev) => {
        void this.onMessage(ev.data);
      };
      try {
        this.port.start();
      } catch {
      }
    }
    sessionState() {
      this.port.postMessage({ type: "SESSION_STATE", epoch: this.bridge?.epoch ?? 0, active: this.ready && !this.muted });
    }
    finishRecord(words, result, returnBuffer) {
      this.port.postMessage({ type: "RECORD_RESULT", token: words[1], epoch: words[2], result });
      if (returnBuffer) this.port.postMessage({ type: "HOT_BUFFER_RETURN", buffer: words.buffer }, [words.buffer]);
    }
    drainPort(result) {
      while (this.portCount) {
        const words = this.popPort();
        this.finishRecord(words, result, true);
      }
    }
    popPort() {
      if (!this.portCount) return null;
      const words = this.portQueue[this.portRead];
      this.portQueue[this.portRead] = null;
      this.portRead = (this.portRead + 1) % PORT_CAPACITY;
      this.portCount--;
      return words;
    }
    fence() {
      this.bridge?.panic();
      this.reservations?.clear();
      this.drainPort(OLD_EPOCH);
    }
    clearOutputs(outputs) {
      for (const out of outputs) for (const channel of out ?? []) channel?.fill(0);
    }
    async onMessage(msg) {
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "STOP") {
        this.stopped = true;
        this.muted = true;
        this.ready = false;
        this.fence();
        this.bridge?.destroy();
        this.bridge = null;
        return;
      }
      if (this.stopped) return;
      if (msg.type === "INIT") {
        const attemptId = Number(msg.attemptId) || 0;
        this.port.postMessage({ type: "INIT_ACK", attemptId, state: this.ready ? "ready" : this.initializing ? "initializing" : "idle" });
        if (this.ready || this.initializing) return;
        this.initializing = true;
        try {
          this.profile = Number(msg.profile) >>> 0;
          const bridge = await createRealKernelBridge({ ...msg, profile: this.profile }, sampleRate);
          if (this.stopped) {
            bridge.destroy();
            return;
          }
          this.bridge = bridge;
          this.reservations = new RenderReservations(renderUnitLimit(this.profile, sampleRate), this.profile === 1 ? 32 : 512);
          this.ready = true;
          this.muted = true;
          this.port.postMessage({
            type: "READY",
            sampleRate,
            epoch: bridge.epoch,
            transport: this.ring ? "ringbuf-sab" : "message-port-pool",
            profile: this.profile
          });
        } catch (error) {
          this.port.postMessage({ type: "FAULT", reason: error instanceof Error ? error.message : String(error), stage: "kernel-bridge-create" });
        } finally {
          this.initializing = false;
        }
        return;
      }
      if (!this.bridge) return;
      if (msg.type === "HOT_TONE_PLAN") {
        const buffer = msg.buffer;
        if (buffer?.byteLength !== BROWSER_C11_RECORD_BYTES) return;
        const words = new Uint32Array(buffer);
        if (!this.ready || this.muted) {
          this.finishRecord(words, INACTIVE, true);
          return;
        }
        if (this.portCount === PORT_CAPACITY) {
          this.finishRecord(words, INGRESS_FULL, true);
          return;
        }
        this.portQueue[this.portWrite] = words;
        this.portWrite = (this.portWrite + 1) % PORT_CAPACITY;
        this.portCount++;
      } else if (msg.type === "PANIC") {
        this.fence();
        this.port.postMessage({ type: "PANIC_DONE", epoch: this.bridge.epoch, active: !this.muted });
      } else if (msg.type === "SET_MUTED") {
        const muted = !!msg.muted;
        if (muted && !this.muted) this.fence();
        this.muted = muted;
        this.sessionState();
      }
    }
    consume(words) {
      const bridge = this.bridge;
      if (!bridge || !this.ready || this.muted) return INACTIVE;
      if (!validateBrowserC11Record(words)) return BAD_RECORD;
      if ((words[0] & 255) !== (this.profile === 1 ? 2 : 1)) return BAD_RECORD;
      if (words[2] !== bridge.epoch) return OLD_EPOCH;
      const contextTarget = words[3] + words[4] * 4294967296;
      if (!Number.isSafeInteger(contextTarget) || contextTarget < currentFrame) return STALE;
      const kernelTarget = bridge.renderedFrames + contextTarget - currentFrame;
      const reservations = this.reservations;
      const slot = reservations.reserve(words[1], recordRenderUnits(words), recordVoiceCount(words), kernelTarget, kernelTarget + recordDuration(words));
      if (slot < 0) return INGRESS_FULL;
      const lo = words[3], hi = words[4];
      words[3] = kernelTarget >>> 0;
      words[4] = Math.floor(kernelTarget / 4294967296);
      const result = bridge.submitRecord(words);
      words[3] = lo;
      words[4] = hi;
      if (result !== 0) reservations.release(slot);
      return result;
    }
    process(_inputs, outputs) {
      const main = outputs[0];
      if (!main?.[0]) return !this.stopped;
      const L = main[0], R = main[1] ?? main[0];
      this.clearOutputs(outputs);
      if (!this.ready || !this.bridge) return !this.stopped;
      if (this.lastContextEnd !== null && currentFrame !== this.lastContextEnd) {
        this.fence();
        this.sessionState();
      }
      this.lastContextEnd = currentFrame + L.length;
      for (let i = 0; i < MAX_RECORDS_PER_CALLBACK; i++) {
        const words = this.ring ? this.ring.tryPop() : this.popPort();
        if (!words) break;
        this.finishRecord(words, this.consume(words), !this.ring);
      }
      if (this.muted) return true;
      let off = 0;
      while (off < L.length) {
        const n = Math.min(L.length - off, this.bridge.maxRenderFrames);
        this.bridge.render(n);
        const l = this.bridge.outputLeft(), r = this.bridge.outputRight();
        for (let i = 0; i < n; i++) {
          L[off + i] = l[i];
          R[off + i] = r[i];
        }
        if (this.profile === 1) {
          for (let route = 0; route < ENTROPHON_AUX_MAX; route++) {
            const out = outputs[route + 1];
            if (!out?.[0]) continue;
            const aux = this.bridge.outputAux(route);
            const aL = out[0], aR = out[1] ?? out[0];
            for (let i = 0; i < n; i++) {
              aL[off + i] = aux[i];
              aR[off + i] = aux[i];
            }
          }
        }
        off += n;
      }
      const reservations = this.reservations;
      for (let i = 0; i < reservations.states.length; i++) {
        if (!reservations.states[i]) continue;
        if (reservations.states[i] === 1 && this.bridge.renderedFrames > reservations.frames[i]) {
          reservations.states[i] = 2;
          this.port.postMessage({ type: "RENDER_STARTED", token: reservations.tokens[i], epoch: this.bridge.epoch });
        }
        if (this.bridge.renderedFrames >= reservations.ends[i]) {
          this.port.postMessage({ type: "RECORD_ENDED", token: reservations.tokens[i], epoch: this.bridge.epoch });
          reservations.release(i);
        }
      }
      return true;
    }
  };
  registerProcessor("xensonar-c11-host", XensonarC11Processor);
})();
