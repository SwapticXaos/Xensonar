/* XenSonar native audio shim (NATIVE-GRAPH-01).

   An AudioContext with the Web Audio API that renders in the native engine of the desktop shell instead of the
   web view. The JS code of XenSonar stays the same: it creates nodes, connects them and schedules automation as
   before; this file turns every call into a command for the native graph (a port of Chromium's Web Audio
   implementation, so it sounds like the browser).

   - Commands are collected per microtask and sent as one JSON batch.
   - currentTime follows the native clock (stamps from the engine, extrapolated between stamps).
   - AudioParam.value reads a JS mirror of the automation timeline.
   - AudioBuffers stay ordinary web view AudioBuffers; their samples are uploaded once and re-sent when they change.
   - OfflineAudioContext and decodeAudioData stay in the web view.

   The transport is pluggable: the desktop shell supplies one (window.__xenNativeAudioTransport); the A/B test
   harness uses the record transport, which turns a scene into a command log for the offline renderer. */
(function (root) {
  'use strict';
  if (root.__xenNativeAudioShim) return;

  const Real = {
    AudioContext: root.AudioContext,
    AudioWorkletNode: root.AudioWorkletNode,
    OfflineAudioContext: root.OfflineAudioContext,
  };

  // ------------------------------------------------------------------ helpers

  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : (v == null ? null : (isNaN(+v) ? null : +v)));
  const floatArray = (a) => Array.from(a, (x) => (isFinite(x) ? x : 0));
  const dbg = (...a) => { if (root.__xenNativeAudioDebug) console.log('[native-audio]', ...a); };

  let nextContextId = 1;
  const contexts = new Map();

  // ------------------------------------------------------------------ AudioParam with a JS mirror of the timeline

  class NativeAudioParam {
    constructor(node, name, def, min, max, rate, fixedRate) {
      this._node = node; this._name = name;
      this._def = def; this._min = min; this._max = max;
      this._rate = rate; this._fixed = !!fixedRate;
      this._v = def;                 // intrinsic value
      this._ev = [];                 // mirror of the event list
    }
    get defaultValue() { return this._def; }
    get minValue() { return this._min; }
    get maxValue() { return this._max; }
    get automationRate() { return this._rate; }
    set automationRate(r) {
      if (r !== 'a-rate' && r !== 'k-rate') return;
      if (this._fixed && r !== this._rate) throw new DOMException('automationRate cannot be changed', 'InvalidStateError');
      this._rate = r; this._cmd('rate', r);
    }
    _clamp(v) { return Math.min(this._max, Math.max(this._min, v)); }
    _cmd(method, ...args) { this._node.context._send(['param', this._node._id, this._name, method, ...args]); }
    _now() { return this._node.context.currentTime; }
    _insert(e) {
      const ev = this._ev;
      let i = ev.length;
      while (i > 0 && ev[i - 1].time > e.time) i--;
      if (i > 0 && ev[i - 1].time === e.time && ev[i - 1].type === e.type) ev[i - 1] = e; else ev.splice(i, 0, e);
      if (ev.length > 64) this._prune();
    }
    _evalTarget(e, pv, atTime) {
      if (e.tc <= 0) return e.value;
      const dt = Math.max(0, atTime - e.time);
      return e.value + (pv - e.value) * Math.exp(-dt / e.tc);
    }
    _prune() {
      const t = this._now(), ev = this._ev;
      let keep = 0;
      for (let i = 0; i + 1 < ev.length && ev[i + 1].time <= t; i++) keep = i + 1;
      if (keep > 0) {
        this._v = this._valueAt(ev[keep].time, keep);
        ev.splice(0, keep);
      }
    }
    _valueAt(t, limit = this._ev.length) {
      const ev = this._ev;
      let v = this._v, pt = 0, pv = v;
      for (let i = 0; i < limit; i++) {
        const e = ev[i], next = i + 1 < limit ? ev[i + 1] : null;
        if (e.type === 'set') {
          if (e.time > t) return this._clamp(v);
          v = pv = e.value; pt = e.time;
        } else if (e.type === 'lin' || e.type === 'exp') {
          const t0 = i === 0 ? e.callTime : pt;
          const v0 = i === 0 ? e.initial : pv;
          if (e.time <= t) { v = pv = e.value; pt = e.time; continue; }
          if (t < t0) return this._clamp(v);
          const span = e.time - t0;
          if (span <= 0) return this._clamp(e.value);
          const f = (t - t0) / span;
          if (e.type === 'lin') return this._clamp(v0 + (e.value - v0) * f);
          if (v0 === 0 || v0 * e.value <= 0) return this._clamp(v0);
          return this._clamp(v0 * Math.pow(e.value / v0, f));
        } else if (e.type === 'target') {
          if (e.time > t) return this._clamp(v);
          if (next && (next.type === 'lin' || next.type === 'exp')) {
            // Explicit ramp start time and reached value at setTargetAtTime -> ramp transition
            // (matches Web Audio spec and native/graph/xg_param.cpp ProcessSetTargetFollowedByRamp).
            const rampStart = Math.min(next.time, Math.max(e.time, next.callTime));
            if (t < rampStart) return this._clamp(this._evalTarget(e, pv, t));
            const reached = this._evalTarget(e, pv, rampStart);
            v = pv = reached;
            pt = rampStart;
            continue;
          }
          const end = next ? Math.min(t, next.time) : t;
          v = this._evalTarget(e, pv, end);
          if (!next || next.time > t) return this._clamp(v);
          pv = v; pt = next.time;
        } else if (e.type === 'curve') {
          if (e.time > t) return this._clamp(v);
          const c = e.curve, n = c.length;
          if (t >= e.time + e.duration) { v = pv = c[n - 1]; pt = e.time + e.duration; continue; }
          const x = (t - e.time) / e.duration * (n - 1), k = Math.floor(x);
          return this._clamp(k + 1 < n ? c[k] + (c[k + 1] - c[k]) * (x - k) : c[n - 1]);
        }
      }
      return this._clamp(v);
    }
    get value() { return this._ev.length ? this._valueAt(this._now()) : this._v; }
    set value(v) {
      v = num(v); if (v == null) return;
      this._v = this._clamp(v);
      const t = this._now();
      this._insert({ type: 'set', time: t, value: this._v });
      this._cmd('set', this._v, t);
    }
    setValueAtTime(v, t) { this._check(t); this._insert({ type: 'set', time: t, value: v }); this._cmd('setValueAtTime', v, t); return this; }
    linearRampToValueAtTime(v, t) {
      this._check(t);
      this._insert({ type: 'lin', time: t, value: v, initial: this.value, callTime: this._now() });
      this._cmd('linearRamp', v, t, null, null); return this;
    }
    exponentialRampToValueAtTime(v, t) {
      this._check(t);
      if (v === 0) throw new RangeError('exponentialRampToValueAtTime: value must not be 0');
      this._insert({ type: 'exp', time: t, value: v, initial: this.value, callTime: this._now() });
      this._cmd('expRamp', v, t, null, null); return this;
    }
    setTargetAtTime(v, t, tc) {
      this._check(t);
      if (!(tc >= 0)) throw new RangeError('setTargetAtTime: timeConstant must be >= 0');
      this._insert({ type: 'target', time: t, value: v, tc });
      this._cmd('setTarget', v, t, tc); return this;
    }
    setValueCurveAtTime(curve, t, d) {
      this._check(t);
      if (!(d > 0)) throw new RangeError('setValueCurveAtTime: duration must be > 0');
      const c = Float32Array.from(curve);
      this._insert({ type: 'curve', time: t, duration: d, curve: c, value: c[c.length - 1] });
      this._cmd('setValueCurve', this._node.context._encodeFloat32Curve(c), t, d); return this;
    }
    cancelScheduledValues(t) {
      this._check(t);
      this._v = this.value;
      this._ev = this._ev.filter((e) => e.time < t);
      this._cmd('cancel', t); return this;
    }
    cancelAndHoldAtTime(t) {
      this._check(t);
      const held = this._valueAt(t);
      let activeRamp = null;
      const ev = this._ev;
      for (let i = 0; i < ev.length; i++) {
        const e = ev[i];
        if (e.time >= t) {
          if (e.type === 'lin' || e.type === 'exp') {
            const prev = i > 0 ? ev[i - 1] : null;
            let t0 = e.callTime;
            if (prev) {
              if (prev.type === 'target') t0 = Math.min(e.time, Math.max(prev.time, e.callTime));
              else if (prev.type === 'curve') t0 = prev.time + prev.duration;
              else t0 = prev.time;
            }
            if (t > t0) activeRamp = { type: e.type, time: t, value: held, callTime: e.callTime, initial: e.initial };
          }
          break;
        }
      }
      const kept = [];
      for (let i = 0; i < ev.length; i++) {
        const e = ev[i];
        if (e.time >= t) break;
        if (e.type === 'curve' && e.time + e.duration > t) {
          const newDur = t - e.time;
          const n = e.curve.length;
          const samples = Math.max(2, Math.ceil((newDur / e.duration) * (n - 1)) + 1);
          const cut = new Float32Array(samples);
          for (let k = 0; k < samples - 1; k++) {
            const frac = (k / (samples - 1)) * (newDur / e.duration) * (n - 1);
            const idx = Math.floor(frac);
            cut[k] = idx + 1 < n ? e.curve[idx] + (e.curve[idx + 1] - e.curve[idx]) * (frac - idx) : e.curve[n - 1];
          }
          cut[samples - 1] = held;
          kept.push({ type: 'curve', time: e.time, duration: newDur, curve: cut, value: held });
        } else {
          kept.push(e);
        }
      }
      this._ev = kept;
      if (activeRamp) this._insert(activeRamp);
      else this._insert({ type: 'set', time: t, value: held });
      this._cmd('cancelAndHold', t); return this;
    }
    _check(t) { if (!(typeof t === 'number' && t >= 0 && isFinite(t))) throw new RangeError('time must be a finite non-negative number'); }
  }

  // ------------------------------------------------------------------ nodes

  const registry = typeof FinalizationRegistry === 'function'
    ? new FinalizationRegistry(({ cid, id }) => {
        // Holding ctx here would keep its destination and all active nodes alive after close().
        const ctx = contexts.get(cid);
        if (!ctx) return;
        ctx._nodes?.delete(id);
        ctx._bufferEntriesById?.delete(id);
        ctx._forgetCopy(id);
        ctx._wavePreviews?.delete(id);
        if (ctx.state !== 'closed') {
          ctx._send(['release', id]);
          ctx._transport?.releaseResource?.(cid, id);
        }
      })
    : null;

  class NativeAudioNode extends EventTarget {
    constructor(ctx, type, inputs, outputs, opts = {}, ch = {}) {
      super();
      this._ctx = ctx; this._id = type === 'destination' ? 0 : ctx._nextId++; this._type = type;
      this._in = inputs; this._out = outputs;
      this._channelCount = ch.count ?? 2;
      this._channelCountMode = ch.mode ?? 'max';
      this._channelInterpretation = ch.interp ?? 'speakers';
      this._params = {};
      ctx._send(['create', this._id, type, opts]);
      if (registry) registry.register(this, { cid: ctx._cid, id: this._id });
    }
    _param(name, def, min, max, rate = 'a-rate', fixed = false) {
      const p = new NativeAudioParam(this, name, def, min, max, rate, fixed);
      this._params[name] = p;
      return p;
    }
    get context() { return this._ctx; }
    get numberOfInputs() { return this._in; }
    get numberOfOutputs() { return this._out; }
    get channelCount() { return this._channelCount; }
    set channelCount(n) { this._channelCount = n | 0; this._ctx._send(['prop', this._id, 'channelCount', n | 0]); }
    get channelCountMode() { return this._channelCountMode; }
    set channelCountMode(m) { this._channelCountMode = m; this._ctx._send(['prop', this._id, 'channelCountMode', m]); }
    get channelInterpretation() { return this._channelInterpretation; }
    set channelInterpretation(m) { this._channelInterpretation = m; this._ctx._send(['prop', this._id, 'channelInterpretation', m]); }
    connect(dest, output = 0, input = 0) {
      if (dest instanceof NativeAudioParam) {
        if (dest._node.context !== this._ctx) throw new DOMException('different context', 'InvalidAccessError');
        this._ctx._send(['connectParam', this._id, dest._node._id, dest._name, output | 0]);
        return undefined;
      }
      if (!(dest instanceof NativeAudioNode)) throw new TypeError('connect: not an AudioNode of this context');
      if (dest._ctx !== this._ctx) throw new DOMException('different context', 'InvalidAccessError');
      if (output >= this._out || input >= dest._in) throw new DOMException('index out of range', 'IndexSizeError');
      this._ctx._send(['connect', this._id, dest._id, output | 0, input | 0]);
      return dest;
    }
    disconnect(a, b, c) {
      if (a === undefined) { this._ctx._send(['disconnect', this._id, -1, -1, -1]); return; }
      if (typeof a === 'number') { this._ctx._send(['disconnect', this._id, -1, a | 0, -1]); return; }
      if (a instanceof NativeAudioParam) { this._ctx._send(['disconnectParam', this._id, a._node._id, a._name, b === undefined ? -1 : b | 0]); return; }
      if (a instanceof NativeAudioNode) {
        this._ctx._send(['disconnect', this._id, a._id, b === undefined ? -1 : b | 0, c === undefined ? -1 : c | 0]);
        return;
      }
    }
  }

  class NativeDestination extends NativeAudioNode {
    constructor(ctx, channels) {
      super(ctx, 'destination', 1, 1, {}, { count: channels, mode: 'explicit' });
      this._maxChannels = channels;
    }
    get maxChannelCount() { return this._maxChannels; }
  }

  class NativeScheduledSource extends NativeAudioNode {
    constructor(...a) { super(...a); this._onended = null; this._started = false; }
    get onended() { return this._onended; }
    set onended(f) { this._onended = typeof f === 'function' ? f : null; }
    start(when = 0, offset, duration) {
      if (this._started) throw new DOMException('cannot call start more than once', 'InvalidStateError');
      this._beforeStart?.();
      this._started = true;
      this._ctx._send(['start', this._id, Math.max(0, num(when) ?? 0), offset === undefined ? null : num(offset), duration === undefined ? null : num(duration)]);
      this._ctx._live.set(this._id, this);    // keep the JS object (and its onended) alive while it plays
    }
    stop(when = 0) {
      if (!this._started) throw new DOMException('cannot call stop without calling start first', 'InvalidStateError');
      this._ctx._send(['stop', this._id, Math.max(0, num(when) ?? 0)]);
    }
    _ended() {
      this._ctx._live.delete(this._id);
      const ev = new Event('ended');
      try { this._onended?.call(this, ev); } catch (e) { setTimeout(() => { throw e; }); }
      this.dispatchEvent(ev);
    }
  }

  const FLT = 3.4028234663852886e38;

  class NativeGainNode extends NativeAudioNode {
    constructor(ctx, o = {}) { super(ctx, 'gain', 1, 1, {}); this.gain = this._param('gain', 1, -FLT, FLT); applyOptions(this, o); }
  }

  class NativeOscillatorNode extends NativeScheduledSource {
    constructor(ctx, o = {}) {
      super(ctx, 'oscillator', 0, 1, {});
      const nyq = ctx.sampleRate / 2;
      this.frequency = this._param('frequency', 440, -nyq, nyq);
      this.detune = this._param('detune', 0, -153600, 153600);
      this._waveType = 'sine';
      if (o.periodicWave) this.setPeriodicWave(o.periodicWave); else if (o.type) this.type = o.type;
      applyOptions(this, o, ['type', 'periodicWave']);
    }
    get type() { return this._waveType; }
    set type(t) {
      if (t === 'custom') throw new DOMException('use setPeriodicWave', 'InvalidStateError');
      if (!['sine', 'square', 'sawtooth', 'triangle'].includes(t)) return;
      this._waveType = t; this._ctx._send(['prop', this._id, 'type', t]);
    }
    setPeriodicWave(w) { this._waveType = 'custom'; this._ctx._send(['prop', this._id, 'periodicWave', w._id]); }
  }

  class NativeConstantSourceNode extends NativeScheduledSource {
    constructor(ctx, o = {}) { super(ctx, 'constant', 0, 1, {}); this.offset = this._param('offset', 1, -FLT, FLT); applyOptions(this, o); }
  }

  class NativeBufferSourceNode extends NativeScheduledSource {
    constructor(ctx, o = {}) {
      super(ctx, 'buffersource', 0, 1, {});
      this.playbackRate = this._param('playbackRate', 1, -FLT, FLT, 'k-rate', true);
      this.detune = this._param('detune', 0, -FLT, FLT, 'k-rate', true);
      this._buffer = null; this._loop = false; this._loopStart = 0; this._loopEnd = 0;
      applyOptions(this, o);
    }
    get buffer() { return this._buffer; }
    set buffer(b) {
      if (b && this._buffer) throw new DOMException('buffer already set', 'InvalidStateError');
      // Capture samples at start(), or immediately on a late assignment.
      // Pending sources keep the JS object so edits through existing views are visible.
      if (this._started) this._bindBuffer(b);
      this._buffer = b || null;
    }
    _bindBuffer(b) {
      const id = b ? this._ctx._bufferId(b) : null;
      if (id != null && this._ctx._queue.length > 0 && this._ctx._transport.isResourcePending?.(this._ctx._cid, id)) {
        this._ctx._flush();
      }
      this._ctx._send(['prop', this._id, 'buffer', id]);
    }
    _beforeStart() {
      if (this._buffer) this._bindBuffer(this._buffer);
    }
    get loop() { return this._loop; }
    set loop(v) { this._loop = !!v; this._ctx._send(['prop', this._id, 'loop', !!v]); }
    get loopStart() { return this._loopStart; }
    set loopStart(v) { this._loopStart = +v || 0; this._ctx._send(['prop', this._id, 'loopStart', this._loopStart]); }
    get loopEnd() { return this._loopEnd; }
    set loopEnd(v) { this._loopEnd = +v || 0; this._ctx._send(['prop', this._id, 'loopEnd', this._loopEnd]); }
  }

  class NativeBiquadFilterNode extends NativeAudioNode {
    constructor(ctx, o = {}) {
      super(ctx, 'biquad', 1, 1, {});
      const nyq = ctx.sampleRate / 2;
      this.frequency = this._param('frequency', 350, 0, nyq);
      this.Q = this._param('Q', 1, -FLT, FLT);
      this.gain = this._param('gain', 0, -FLT, 1541.273681640625);
      this.detune = this._param('detune', 0, -153600, 153600);
      this._ftype = 'lowpass';
      applyOptions(this, o);
    }
    get type() { return this._ftype; }
    set type(t) {
      if (!['lowpass', 'highpass', 'bandpass', 'lowshelf', 'highshelf', 'peaking', 'notch', 'allpass'].includes(t)) return;
      this._ftype = t; this._ctx._send(['prop', this._id, 'type', t]);
    }
    getFrequencyResponse(freqs, mag, phase) {
      const c = biquadCoefficients(this._ftype, this.frequency.value / (this._ctx.sampleRate / 2) * (this.detune.value ? Math.pow(2, this.detune.value / 1200) : 1), this.Q.value, this.gain.value);
      const nyq = this._ctx.sampleRate / 2;
      for (let k = 0; k < freqs.length; k++) {
        const f = freqs[k] / nyq;
        if (f < 0 || f > 1) { mag[k] = NaN; phase[k] = NaN; continue; }
        const w = -Math.PI * f, zr = Math.cos(w), zi = Math.sin(w);
        const z2r = zr * zr - zi * zi, z2i = 2 * zr * zi;
        const nr = c.b0 + c.b1 * zr + c.b2 * z2r, ni = c.b1 * zi + c.b2 * z2i;
        const dr = 1 + c.a1 * zr + c.a2 * z2r, di = c.a1 * zi + c.a2 * z2i;
        const den = dr * dr + di * di, rr = (nr * dr + ni * di) / den, ri = (ni * dr - nr * di) / den;
        mag[k] = Math.hypot(rr, ri); phase[k] = Math.atan2(ri, rr);
      }
    }
  }

  function biquadCoefficients(type, f, q, g) {
    const n = (b0, b1, b2, a0, a1, a2) => ({ b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 });
    const A = Math.pow(10, g / 40);
    f = Math.max(0, type === 'bandpass' ? f : Math.min(1, f));
    const w0 = Math.PI * f, cw = Math.cos(w0), sw = Math.sin(w0);
    switch (type) {
      case 'lowpass': if (f >= 1) return n(1, 0, 0, 1, 0, 0); if (f <= 0) return n(0, 0, 0, 1, 0, 0);
        { const al = sw / (2 * Math.pow(10, q / 20)), b = (1 - cw) / 2; return n(b, 2 * b, b, 1 + al, -2 * cw, 1 - al); }
      case 'highpass': if (f >= 1) return n(0, 0, 0, 1, 0, 0); if (f <= 0) return n(1, 0, 0, 1, 0, 0);
        { const al = sw / (2 * Math.pow(10, q / 20)), b = (1 + cw) / 2; return n(b, -2 * b, b, 1 + al, -2 * cw, 1 - al); }
      case 'bandpass': if (!(f > 0 && f < 1)) return n(0, 0, 0, 1, 0, 0); if (q <= 0) return n(1, 0, 0, 1, 0, 0);
        { const al = sw / (2 * q); return n(al, 0, -al, 1 + al, -2 * cw, 1 - al); }
      case 'lowshelf': case 'highshelf': {
        if (f >= 1) return type === 'lowshelf' ? n(A * A, 0, 0, 1, 0, 0) : n(1, 0, 0, 1, 0, 0);
        if (f <= 0) return type === 'lowshelf' ? n(1, 0, 0, 1, 0, 0) : n(A * A, 0, 0, 1, 0, 0);
        const al = 0.5 * sw * Math.sqrt((A + 1 / A) * (1 - 1) + 2), k2 = 2 * Math.sqrt(A) * al, ap = A + 1, am = A - 1;
        return type === 'lowshelf'
          ? n(A * (ap - am * cw + k2), 2 * A * (am - ap * cw), A * (ap - am * cw - k2), ap + am * cw + k2, -2 * (am + ap * cw), ap + am * cw - k2)
          : n(A * (ap + am * cw + k2), -2 * A * (am + ap * cw), A * (ap + am * cw - k2), ap - am * cw + k2, 2 * (am - ap * cw), ap - am * cw - k2);
      }
      case 'peaking': if (!(f > 0 && f < 1)) return n(1, 0, 0, 1, 0, 0); if (q <= 0) return n(A * A, 0, 0, 1, 0, 0);
        { const al = sw / (2 * q); return n(1 + al * A, -2 * cw, 1 - al * A, 1 + al / A, -2 * cw, 1 - al / A); }
      case 'notch': if (!(f > 0 && f < 1)) return n(1, 0, 0, 1, 0, 0); if (q <= 0) return n(0, 0, 0, 1, 0, 0);
        { const al = sw / (2 * q); return n(1, -2 * cw, 1, 1 + al, -2 * cw, 1 - al); }
      case 'allpass': if (!(f > 0 && f < 1)) return n(1, 0, 0, 1, 0, 0); if (q <= 0) return n(-1, 0, 0, 1, 0, 0);
        { const al = sw / (2 * q); return n(1 - al, -2 * cw, 1 + al, 1 + al, -2 * cw, 1 - al); }
    }
    return n(1, 0, 0, 1, 0, 0);
  }

  class NativeDelayNode extends NativeAudioNode {
    constructor(ctx, o = {}) {
      const max = o.maxDelayTime ?? 1;
      if (!(max > 0 && max < 180)) throw new DOMException('maxDelayTime out of range', 'NotSupportedError');
      super(ctx, 'delay', 1, 1, { maxDelayTime: max });
      this.delayTime = this._param('delayTime', 0, 0, max);
      applyOptions(this, o, ['maxDelayTime']);
    }
  }

  class NativeStereoPannerNode extends NativeAudioNode {
    constructor(ctx, o = {}) { super(ctx, 'stereopanner', 1, 1, {}, { count: 2, mode: 'clamped-max' }); this.pan = this._param('pan', 0, -1, 1); applyOptions(this, o); }
  }

  class NativeWaveShaperNode extends NativeAudioNode {
    constructor(ctx, o = {}) { super(ctx, 'waveshaper', 1, 1, {}); this._curve = null; this._oversample = 'none'; applyOptions(this, o); }
    get curve() { return this._curve; }
    set curve(c) {
      this._curve = c ? Float32Array.from(c) : null;
      this._ctx._send(['prop', this._id, 'curve', c ? this._ctx._encodeFloat32Curve(this._curve) : []]);
    }
    get oversample() { return this._oversample; }
    set oversample(v) { if (!['none', '2x', '4x'].includes(v)) return; this._oversample = v; this._ctx._send(['prop', this._id, 'oversample', v]); }
  }

  class NativeDynamicsCompressorNode extends NativeAudioNode {
    constructor(ctx, o = {}) {
      super(ctx, 'compressor', 1, 1, {}, { count: 2, mode: 'clamped-max' });
      this.threshold = this._param('threshold', -24, -100, 0, 'k-rate', true);
      this.knee = this._param('knee', 30, 0, 40, 'k-rate', true);
      this.ratio = this._param('ratio', 12, 1, 20, 'k-rate', true);
      this.attack = this._param('attack', 0.003, 0, 1, 'k-rate', true);
      this.release = this._param('release', 0.25, 0, 1, 'k-rate', true);
      this._reduction = 0;
      applyOptions(this, o);
    }
    get reduction() { return this._reduction; }
  }

  class NativeChannelSplitterNode extends NativeAudioNode {
    constructor(ctx, o = {}) {
      const n = o.numberOfOutputs ?? 6;
      super(ctx, 'splitter', 1, n, { numberOfOutputs: n }, { count: n, mode: 'explicit', interp: 'discrete' });
    }
  }

  class NativeChannelMergerNode extends NativeAudioNode {
    constructor(ctx, o = {}) {
      const n = o.numberOfInputs ?? 6;
      super(ctx, 'merger', n, 1, { numberOfInputs: n }, { count: 1, mode: 'explicit' });
    }
  }

  class NativeConvolverNode extends NativeAudioNode {
    constructor(ctx, o = {}) {
      super(ctx, 'convolver', 1, 1, {}, { count: 2, mode: 'clamped-max' });
      this._buffer = null; this._normalize = !o.disableNormalization;
      if (!this._normalize) this._ctx._send(['prop', this._id, 'normalize', false]);
      if (o.buffer) this.buffer = o.buffer;
    }
    get normalize() { return this._normalize; }
    set normalize(v) { this._normalize = !!v; this._ctx._send(['prop', this._id, 'normalize', !!v]); }
    get buffer() { return this._buffer; }
    set buffer(b) {
      if (b && b.sampleRate !== this._ctx.sampleRate) throw new DOMException('buffer sample rate does not match the context', 'NotSupportedError');
      const bufferId = b ? this._ctx._bufferId(b) : null;
      this._buffer = b || null;
      if (bufferId != null && this._ctx._queue.length > 0 && this._ctx._transport.isResourcePending?.(this._ctx._cid, bufferId)) {
        this._ctx._flush();
      }
      this._ctx._send(['prop', this._id, 'buffer', bufferId]);
    }
  }

  /* AnalyserNode: the engine sends the last fftSize samples on request; the FFT, the Blackman window, smoothing
     and dB conversion follow Blink's RealtimeAnalyser and run here. Data is one display frame old at most. */
  class NativeAnalyserNode extends NativeAudioNode {
    constructor(ctx, o = {}) {
      super(ctx, 'analyser', 1, 1, {}, { count: 2 });
      this._fft = 2048; this._smooth = 0.8; this._min = -100; this._max = -30;
      this._time = new Float32Array(32768); this._mag = new Float32Array(1024);
      this._re = null; this._im = null; this._win = null; this._winSize = 0;
      this._lastAnalysis = -1; this._snapshot = 0; this._reqPending = false; this._reqAt = 0;
      applyOptions(this, o);
      this._request();
    }
    _ensureFftBuffers(n) {
      if (this._winSize === n) return;
      this._winSize = n;
      this._re = new Float64Array(n);
      this._im = new Float64Array(n);
      const win = new Float64Array(n), a0 = 0.42, a1 = 0.5, a2 = 0.08;
      for (let i = 0; i < n; i++) {
        const x = i / n;
        win[i] = a0 - a1 * Math.cos(2 * Math.PI * x) + a2 * Math.cos(4 * Math.PI * x);
      }
      this._win = win;
    }
    _request() {
      const now = performance.now();
      if (this._reqPending && now - this._reqAt < 50) return;
      // Live visual meters/analysers run smoothly at ~30 Hz; pacing avoids 60 Hz x 11 KB Base64 IPC storms across rooms.
      if (this._ctx._transport.stamps && this._reqAt > 0 && now - this._reqAt < 33) return;
      this._reqPending = true;
      this._reqAt = now;
      this._ctx._send(['analyse', this._id]);
    }
    _onSnapshot(data) {
      this._reqPending = false;
      this._time.set(data.subarray(Math.max(0, data.length - this._fft)), 0);
      this._snapshot++;
    }
    get fftSize() { return this._fft; }
    set fftSize(n) {
      n = n | 0;
      if (n < 32 || n > 32768 || (n & (n - 1))) throw new DOMException('fftSize must be a power of 2 in [32, 32768]', 'IndexSizeError');
      if (n !== this._fft) { this._fft = n; this._mag = new Float32Array(n / 2); this._ctx._send(['prop', this._id, 'fftSize', n]); }
    }
    get frequencyBinCount() { return this._fft / 2; }
    get smoothingTimeConstant() { return this._smooth; }
    set smoothingTimeConstant(v) { this._smooth = Math.min(1, Math.max(0, +v)); }
    get minDecibels() { return this._min; }
    set minDecibels(v) { this._min = +v; }
    get maxDecibels() { return this._max; }
    set maxDecibels(v) { this._max = +v; }
    _analyse() {
      this._request();
      if (this._lastAnalysis === this._snapshot) return;
      this._lastAnalysis = this._snapshot;
      const n = this._fft;
      this._ensureFftBuffers(n);
      const re = this._re, im = this._im, win = this._win, time = this._time;
      im.fill(0);
      for (let i = 0; i < n; i++) re[i] = time[i] * win[i];
      fft(re, im);
      // magnitude scale 1/n on the plain DFT, measured against Chromium's getFloatFrequencyData (tools/native-ab)
      const k = this._smooth, scale = 1 / n, mag = this._mag;
      for (let i = 0; i < n / 2; i++) {
        const m = i === 0 ? Math.abs(re[0]) * scale : Math.hypot(re[i], im[i]) * scale;
        const v = k * mag[i] + (1 - k) * m;
        mag[i] = isFinite(v) ? v : 0;
      }
    }
    getFloatFrequencyData(a) { this._analyse(); const m = this._mag, len = Math.min(m.length, a.length); for (let i = 0; i < len; i++) a[i] = 20 * Math.log10(m[i]); }
    getByteFrequencyData(a) {
      this._analyse();
      const m = this._mag, len = Math.min(m.length, a.length), r = this._max === this._min ? 1 : 1 / (this._max - this._min);
      for (let i = 0; i < len; i++) { const db = 20 * Math.log10(m[i]); a[i] = Math.max(0, Math.min(255, 255 * (db - this._min) * r)); }
    }
    getFloatTimeDomainData(a) { this._request(); const len = Math.min(this._fft, a.length); for (let i = 0; i < len; i++) a[i] = this._time[i]; }
    getByteTimeDomainData(a) { this._request(); const len = Math.min(this._fft, a.length); for (let i = 0; i < len; i++) a[i] = Math.max(0, Math.min(255, 128 * (this._time[i] + 1))); }
  }

  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let j = 0; j < len / 2; j++) {
          const ur = re[i + j], ui = im[i + j];
          const vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr;
          re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi;
          const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
        }
      }
    }
  }

  function applyOptions(node, o, skip = []) {
    if (!o) return;
    for (const [k, v] of Object.entries(o)) {
      if (skip.includes(k) || v === undefined) continue;
      if (node._params[k]) node._params[k].value = v;
      else if (k === 'channelCount' || k === 'channelCountMode' || k === 'channelInterpretation') node[k] = v;
      else if (k in node) node[k] = v;
    }
  }

  class NativePeriodicWave {
    constructor(ctx, real, imag, disableNormalization) {
      this._id = ctx._nextId++;
      registry?.register(this, { cid: ctx._cid, id: this._id });
      ctx._send(['wave', this._id, floatArray(real), floatArray(imag), !!disableNormalization]);
    }
  }

  // ------------------------------------------------------------------ context

  // Keep the native ID stable. The graph binds the shared data object, not the map slot.
  // Eviction forgets the comparison copy only. An unknown version requires a fresh upload.
  // FLUID-02: Immutable/revisioned buffers (decoders, offline renders, preview caches) use
  // O(1) identity without full-sample sameWords() scans or 32 MiB comparison copies.
  const snapshotBudget = 32 * 1024 * 1024;
  const sealedBufferRevs = new WeakMap();
  function sealAudioBuffer(b, rev) {
    if (!b || typeof b !== 'object') return b;
    const cur = sealedBufferRevs.get(b) || (typeof b.__xenBufferRev === 'number' && Number.isFinite(b.__xenBufferRev) ? b.__xenBufferRev : 0);
    const next = (typeof rev === 'number' && Number.isFinite(rev) && rev > 0) ? rev : (cur > 0 ? cur : 1);
    sealedBufferRevs.set(b, next);
    try {
      b.__xenImmutable = true;
      b.__xenBufferRev = next;
    } catch (_) {}
    return b;
  }
  function touchAudioBuffer(b) {
    if (!b || typeof b !== 'object') return b;
    const cur = sealedBufferRevs.get(b) || (typeof b.__xenBufferRev === 'number' && Number.isFinite(b.__xenBufferRev) ? b.__xenBufferRev : 0);
    const next = cur + 1;
    sealedBufferRevs.set(b, next);
    try {
      b.__xenImmutable = true;
      b.__xenBufferRev = next;
    } catch (_) {}
    return b;
  }
  function getSealedBufferRev(b) {
    if (!b || typeof b !== 'object') return 0;
    const wmRev = sealedBufferRevs.get(b) || 0;
    if (b.__xenImmutable === true) {
      const propRev = typeof b.__xenBufferRev === 'number' && Number.isFinite(b.__xenBufferRev) && b.__xenBufferRev > 0
        ? b.__xenBufferRev : 1;
      return Math.max(wmRev, propRev);
    }
    return wmRev;
  }
  root.__xenSealAudioBuffer = sealAudioBuffer;
  root.__xenTouchAudioBuffer = touchAudioBuffer;

  function sameWords(old, channels) {
    if (!old || old.length !== channels.length) return false;
    for (let c = 0; c < channels.length; ++c) {
      const data = channels[c], before = old[c];
      if (before.length !== data.length) return false;
      const words = new Uint32Array(data.buffer, data.byteOffset, data.length);
      for (let i = 0; i < words.length; ++i) if (words[i] !== before[i]) return false;
    }
    return true;
  }

  // FLUID-03: Extract resource/node dependency metadata from a command batch so the native transport
  // can dispatch unrelated live notes/worklet/param commands without waiting on an in-flight PCM upload.
  function extractBatchMeta(q) {
    const deps = new Set();
    const nodes = new Set();
    const refs = new Set();
    const releases = new Set();
    let barrier = false;
    for (let i = 0; i < q.length; i++) {
      const cmd = q[i];
      if (!Array.isArray(cmd) || !cmd.length) continue;
      const op = cmd[0];
      if (op === 'stamp') continue;
      if (op === 'close') { barrier = true; continue; }
      if (op === 'module') { nodes.add(-1); continue; }
      if (op === 'create') {
        if (typeof cmd[1] === 'number') nodes.add(cmd[1]);
        if (cmd[2] === 'worklet') refs.add(-1);
        const opts = cmd[3];
        if (opts && typeof opts === 'object') {
          if (typeof opts.buffer === 'number') deps.add(opts.buffer);
          if (typeof opts.periodicWave === 'number') refs.add(opts.periodicWave);
        }
      } else if (op === 'connect' || op === 'connectParam' || op === 'disconnect' || op === 'disconnectParam') {
        if (typeof cmd[1] === 'number') nodes.add(cmd[1]);
        if (typeof cmd[2] === 'number' && cmd[2] > 0) refs.add(cmd[2]);
      } else if (op === 'prop') {
        if (typeof cmd[1] === 'number') nodes.add(cmd[1]);
        if (cmd[2] === 'buffer' && typeof cmd[3] === 'number') deps.add(cmd[3]);
        else if (cmd[2] === 'periodicWave' && typeof cmd[3] === 'number') refs.add(cmd[3]);
      } else if (op === 'release') {
        if (typeof cmd[1] === 'number') { releases.add(cmd[1]); nodes.add(cmd[1]); }
      } else if (op === 'buffer') {
        if (typeof cmd[1] === 'number') deps.add(cmd[1]);
      } else if (typeof cmd[1] === 'number') {
        nodes.add(cmd[1]);
      }
    }
    return {
      resourceScoped: true,
      barrier,
      deps: deps.size ? [...deps] : null,
      nodes: nodes.size ? [...nodes] : null,
      refs: refs.size ? [...refs] : null,
      releases: releases.size ? [...releases] : null,
    };
  }

  // ------------------------------------------------------------------ worklet messages (same format as xg_jsc_prelude.js)

  const TAG = '\u0001t';
  const wasmBytes = new WeakMap();      // WebAssembly.Module -> bytes (recorded while the shim is installed)
  function b64(u8) {
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(t) {
    const bin = atob(t), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  function encBytes(tag, u8, blobCtx, asyncUploads) {
    if (u8.byteLength >= 4096 && blobCtx && blobCtx._transport) {
      if (asyncUploads && typeof blobCtx._transport.uploadBlobAsync === 'function') {
        const bid = blobCtx._nextBlobId++;
        const copy = u8.slice();
        const slot = { [TAG]: tag, ref: bid };
        asyncUploads.push({ bid, u8: copy, slot });
        return slot;
      }
      if (typeof blobCtx._transport.uploadBlob === 'function') {
        const bid = blobCtx._nextBlobId++;
        if (blobCtx._transport.uploadBlob(blobCtx._cid, bid, u8)) return { [TAG]: tag, ref: bid };
      }
    }
    return { [TAG]: tag, b: b64(u8) };
  }
  function enc(v, blobCtx, asyncUploads) {
    if (v === undefined) return { [TAG]: 'undefined' };
    if (v === null || typeof v !== 'object') {
      if (typeof v === 'number' && !Number.isFinite(v)) return { [TAG]: 'number', v: String(v) };
      return typeof v === 'bigint' ? Number(v) : typeof v === 'function' ? null : v;
    }
    if (ArrayBuffer.isView(v)) return encBytes(v.constructor.name, new Uint8Array(v.buffer, v.byteOffset, v.byteLength), blobCtx, asyncUploads);
    if (v instanceof ArrayBuffer || (typeof SharedArrayBuffer !== 'undefined' && v instanceof SharedArrayBuffer)) return encBytes('ArrayBuffer', new Uint8Array(v), blobCtx, asyncUploads);
    if (typeof WebAssembly !== 'undefined' && v instanceof WebAssembly.Module) {
      const bytes = wasmBytes.get(v);
      if (!bytes) console.warn('[xensonar native audio] a WebAssembly.Module compiled before the native engine started cannot be sent to a worklet');
      return bytes ? encBytes('WebAssembly.Module', bytes, blobCtx, asyncUploads) : null;
    }
    if (Array.isArray(v)) return v.map((x) => enc(x, blobCtx, asyncUploads));
    if (v instanceof Map) return { [TAG]: 'Map', e: [...v].map(([k, x]) => [enc(k, blobCtx, asyncUploads), enc(x, blobCtx, asyncUploads)]) };
    if (v instanceof Set) return { [TAG]: 'Set', e: [...v].map((x) => enc(x, blobCtx, asyncUploads)) };
    if (v instanceof Date) return { [TAG]: 'Date', v: v.getTime() };
    const o = {};
    for (const k of Object.keys(v)) o[k] = enc(v[k], blobCtx, asyncUploads);
    return o;
  }
  function dec(v) {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(dec);
    const t = v[TAG];
    if (t !== undefined) {
      if (t === 'undefined') return undefined;
      if (t === 'number') return Number(v.v);
      if (t === 'ArrayBuffer') return unb64(v.b).buffer;
      if (t === 'WebAssembly.Module') { const bytes = unb64(v.b), m = new WebAssembly.Module(bytes); wasmBytes.set(m, bytes); return m; }
      if (t === 'Map') return new Map(v.e.map(([k, x]) => [dec(k), dec(x)]));
      if (t === 'Set') return new Set(v.e.map(dec));
      if (t === 'Date') return new Date(v.v);
      const C = root[t], u = unb64(v.b);
      return C === DataView ? new DataView(u.buffer) : typeof C === 'function' ? new C(u.buffer) : u;
    }
    const o = {};
    for (const k of Object.keys(v)) o[k] = dec(v[k]);
    return o;
  }
  function trackWebAssembly() {
    const W = root.WebAssembly;
    if (!W || W.__xenTracked) return;
    const copy = (b) => ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength).slice() : new Uint8Array(b).slice();
    const Module = W.Module, compile = W.compile, instantiate = W.instantiate;
    const Tracked = function Module(bytes) { const m = new Module(bytes); wasmBytes.set(m, copy(bytes)); return m; };
    Tracked.prototype = Module.prototype;
    Object.setPrototypeOf(Tracked, Module);
    W.Module = Tracked;
    W.compile = (bytes) => compile.call(W, bytes).then((m) => { wasmBytes.set(m, copy(bytes)); return m; });
    W.instantiate = (src, imports) => {
      if (src instanceof Module) return instantiate.call(W, src, imports);
      const bytes = copy(src);
      return instantiate.call(W, src, imports).then((r) => { wasmBytes.set(r.module, bytes); return r; });
    };
    if (W.compileStreaming) W.compileStreaming = (r) => Promise.resolve(r).then((x) => x.arrayBuffer()).then((b) => W.compile(b));
    if (W.instantiateStreaming) W.instantiateStreaming = (r, imp) => Promise.resolve(r).then((x) => x.arrayBuffer()).then((b) => W.instantiate(b, imp));
    W.__xenTracked = true;
  }

  // ------------------------------------------------------------------ AudioWorklet

  /* AudioWorklet modules in Chromium are ES modules (and may end with `export { ... };`), whereas both the local
     parameterDescriptor preview (`new Function`) and JSC's `JSEvaluateScript` parse classic scripts. Strip top-level
     ES export syntax cleanly so ES-module worklets (such as RawResidentProcessor) load identically to Chromium. */
  function stripWorkletExports(code) {
    const src = String(code);
    if (!/(^|[;\n\r])\s*export\b/.test(src)) return src;
    return src
      .replace(/(^|[;\n\r])\s*export\s*\{[^}]*\}\s*;?/g, '$1')
      .replace(/(^|[;\n\r])\s*export\s+default\s+/g, '$1')
      .replace(/(^|[;\n\r])\s*export\s+(?=(?:async\s+)?(?:function|class|const|let|var)\b)/g, '$1');
  }

  // Processors implemented natively in C++ (native/graph/xg_native_worklets.cpp): when a worklet module registers
  // ONLY native processors on the live transport, skip sending the JS source over IPC and evaluating it in JSC on
  // the audio thread — eliminates room-boot JSC compile stalls with zero behavior change.
  const NATIVE_WORKLET_PROCESSORS = new Set([
    'xensonar-raw-resident-v1',
    'xen-drum-voices',
    'xen-bass-voices',
    'xensonar-eq-live-v2',
    'xensonar-particle-resident-v1',
    'xen-nodal-hold-pcm-nh01',
    'xen-lane-time-pitch-v1',
    'xen-material-phase-v1',
    'xensonar-myzel-g',
    'xen-psylab-v1',
    'xensonar-master-pcm-v2',
    'xensonar-stems-pcm-v1',
    'xen-mt-capture',
  ]);

  // FLUID-07: Cache worklet module preview results by raw source text so repeated blob: URLs across
  // room switches and AudioContext creations skip stripWorkletExports + new Function() compilation.
  const WORKLET_PREVIEW_CACHE = new Map();
  const WORKLET_PREVIEW_CACHE_MAX = 64;

  /* The module's source goes to the native AudioWorkletGlobalScope; its processor names and parameter descriptors are
     read here as well (the node's AudioParams must exist as soon as it is constructed). */
  class NativeAudioWorklet {
    constructor(ctx) { this._ctx = ctx; this._processors = new Map(); this._loaded = new Map(); }
    addModule(url) {
      const ctx = this._ctx;
      const key = String(url);
      if (this._loaded.has(key)) return this._loaded.get(key);
      const p = fetch(key).then((r) => { if (!r.ok) throw new DOMException('AudioWorklet module could not be loaded: ' + key, 'AbortError'); return r.text(); }).then((rawCode) => {
        const cacheKey = String(ctx.sampleRate || 48000) + '\0' + rawCode;
        let entry = WORKLET_PREVIEW_CACHE.get(cacheKey);
        if (!entry) {
          const code = stripWorkletExports(rawCode);
          const found = new Map();
          class Base { constructor() { this.port = { postMessage() {}, addEventListener() {}, removeEventListener() {}, start() {}, close() {} }; } }
          try {
            // eslint-disable-next-line no-new-func
            new Function('registerProcessor', 'AudioWorkletProcessor', 'sampleRate', 'currentTime', 'currentFrame', code)(
              (name, cls) => { found.set(name, Array.from((cls && cls.parameterDescriptors) || [])); }, Base, ctx.sampleRate, 0, 0);
          } catch (e) {
            if (e instanceof SyntaxError) throw new DOMException('AudioWorklet module: ' + e.message, 'AbortError');
            dbg('worklet module preview threw (fine if it only touches the worklet scope)', e);
          }
          let allNative = found.size > 0;
          for (const [name] of found) {
            if (!NATIVE_WORKLET_PROCESSORS.has(name)) allNative = false;
          }
          entry = { code, descriptors: Array.from(found.entries()), allNative };
          if (WORKLET_PREVIEW_CACHE.size >= WORKLET_PREVIEW_CACHE_MAX) {
            WORKLET_PREVIEW_CACHE.delete(WORKLET_PREVIEW_CACHE.keys().next().value);
          }
          WORKLET_PREVIEW_CACHE.set(cacheKey, entry);
        }
        if (!ctx._worklets && !entry.allNative) {
          throw new DOMException('AudioWorklet is not available in the native engine on this system', 'NotSupportedError');
        }
        for (const [name, d] of entry.descriptors) {
          this._processors.set(name, d.slice());
        }
        if ((ctx._transport.stamps || !ctx._worklets) && entry.allNative) return;
        // Isolate each module in its own lexical scope (matching ES module isolation in Chromium)
        // so minified top-level bindings across different worklets never overwrite each other in JSC.
        ctx._send(['module', '(function(){\n' + entry.code + '\n})();']);
        ctx._flush();
      });
      this._loaded.set(key, p);
      p.catch(() => this._loaded.delete(key));
      return p;
    }
  }

  class NativeMessagePort extends EventTarget {
    constructor(node) {
      super();
      this._node = node;
      this._onmessage = null;
      this.onmessageerror = null;
      // Unified monotonic port queue (P06b): guarantees strict FIFO ordering across async 'load',
      // control messages, RFL state updates, and async 'HOLD_TIMBRE' blob uploads while preserving
      // P01b per-gesture coalescing and cancellation semantics.
      this._nextSeq = 1;
      this._inFlight = null;
      this._queue = [];
    }
    get onmessage() { return this._onmessage; }
    set onmessage(f) { this._onmessage = typeof f === 'function' ? f : null; }
    _cancelTimbre(id) {
      const all = id == null;
      if (this._inFlight && this._inFlight.kind === 'timbre' && (all || this._inFlight.id === id)) {
        this._inFlight.cancelled = true;
      }
      if (!this._queue.length) return;
      let w = 0;
      for (let i = 0; i < this._queue.length; i++) {
        const entry = this._queue[i];
        if (entry.kind === 'timbre' && (all || entry.id === id)) continue;
        this._queue[w++] = entry;
      }
      this._queue.length = w;
    }
    _sendPortSync(data) {
      const n = this._node, ctx = n._ctx;
      if (this._closed || ctx._state === 'closed') return;
      const text = JSON.stringify(enc(data, ctx));
      // Coalesce superseded resident RFL state updates queued within the same flush window
      const isRflState = !!(data && data.type === 'state' && typeof data.sequence === 'number' && data.program);
      if (isRflState) {
        const idx = ctx._pendingPortState.get(n._id);
        if (idx !== undefined && ctx._queue[idx] && ctx._queue[idx][0] === 'port' && ctx._queue[idx][1] === n._id) {
          ctx._queue[idx][2] = text;
          return;
        }
        ctx._pendingPortState.set(n._id, ctx._queue.length);
      } else {
        // Non-state messages act as an ordering barrier for this port's queued RFL state.
        ctx._pendingPortState.delete(n._id);
      }
      ctx._send(['port', n._id, text], isRflState);
      // The C11 live flag (d1e) requests playback on receipt. Hand off the
      // existing FIFO before the input handler continues with UI work. Keep
      // scheduled plans and the rest of a synchronous burst microtask-batched.
      if (!ctx._transport.stamps || ctx._state !== 'running' || ctx._attackSent) return;
      const livePlan = n._workletName === 'xensonar-c11-host' && data?.type === 'HOT_TONE_PLAN'
        && data.buffer instanceof ArrayBuffer && data.buffer.byteLength === 64 * 4
        && (new Uint32Array(data.buffer, 0, 1)[0] & 0x10000) !== 0;
      const firstNote = n._workletName === 'xensonar-nodal-instrument-v1'
        && data?.type === 'note' && data.firstHit === true;
      if (livePlan || firstNote) {
        ctx._attackSent = true;
        queueMicrotask(() => { ctx._attackSent = false; });
        ctx._flush();
      }
    }
    _startAsyncEntry(entry) {
      const n = this._node, ctx = n._ctx;
      if (this._closed || ctx._state === 'closed') return;
      const uploads = [];
      const encoded = enc(entry.data, ctx, uploads);
      if (!uploads.length) {
        ctx._pendingPortState.delete(n._id);
        ctx._send(['port', n._id, JSON.stringify(encoded)], false);
        return;
      }
      const job = this._inFlight = {
        seq: entry.seq,
        kind: entry.kind,
        id: entry.id,
        epoch: entry.epoch,
        cancelled: false,
      };
      Promise.all(uploads.map((u) => Promise.resolve(ctx._transport.uploadBlobAsync(ctx._cid, u.bid, u.u8)).then((ok) => {
        if (!ok && !job.cancelled && !this._closed && ctx._state !== 'closed') {
          delete u.slot.ref; u.slot.b = b64(u.u8);
        }
      }, () => {
        if (!job.cancelled && !this._closed && ctx._state !== 'closed') {
          delete u.slot.ref; u.slot.b = b64(u.u8);
        }
      }))).then(() => {
        if (this._inFlight === job) this._inFlight = null;
        if (!job.cancelled && !this._closed && ctx._state !== 'closed') {
          ctx._pendingPortState.delete(n._id);
          ctx._send(['port', n._id, JSON.stringify(encoded)], false);
        }
        if (!this._closed && ctx._state !== 'closed') {
          this._drainQueue();
        }
      });
    }
    _drainQueue() {
      const ctx = this._node._ctx;
      while (!this._inFlight && this._queue.length) {
        if (this._closed || ctx._state === 'closed') { this._queue.length = 0; return; }
        const entry = this._queue.shift();
        if (entry.kind === 'sync') {
          this._sendPortSync(entry.data);
        } else {
          this._startAsyncEntry(entry);
        }
      }
    }
    postMessage(data) {
      const n = this._node, ctx = n._ctx;
      if (this._closed || ctx._state === 'closed') return;
      // Native C++ capture worklets own preallocated buffers and never need JS transfer blocks recycled over IPC.
      if (data && data.kind === 'recycle' && NATIVE_WORKLET_PROCESSORS.has(n._workletName)) return;

      const hasAsyncBlob = !!(ctx._transport && typeof ctx._transport.uploadBlobAsync === 'function');
      const isHoldTimbre = !!(data && data.type === 'HOLD_TIMBRE' && data.tap && hasAsyncBlob);
      const isAsyncLoad = !!(data && data.type === 'load' && hasAsyncBlob);

      // Non-blocking async upload + latest-wins coalescing for HOLD_TIMBRE PCM swaps within the
      // unified port order (never overtakes an in-flight 'load' or intervening control message).
      if (isHoldTimbre) {
        if (this._inFlight && this._inFlight.kind === 'timbre'
            && this._inFlight.id === data.id && this._inFlight.epoch !== data.epoch) {
          this._inFlight.cancelled = true;
        }
        // Coalesce only replaceable pending timbres of the same gesture id and epoch with no
        // intervening control/load barrier (other gestures' timbres keep independent slots).
        for (let i = this._queue.length - 1; i >= 0; i--) {
          const q = this._queue[i];
          if (q.kind !== 'timbre') break;
          if (q.id === data.id) {
            if (q.epoch === data.epoch) {
              q.data = data;
              this._drainQueue();
              return;
            }
            break;
          }
        }
        this._queue.push({ seq: this._nextSeq++, kind: 'timbre', id: data.id, epoch: data.epoch, data });
        this._drainQueue();
        return;
      }

      if (data?.type === 'HOLD_STOP' || data?.type === 'HOLD_START') this._cancelTimbre(data.id);
      if (data?.type === 'HOLD_CLEAR' || data?.type === 'CLEAR' || data?.type === 'dispose') this._cancelTimbre();

      if (isAsyncLoad) {
        this._queue.push({ seq: this._nextSeq++, kind: 'load', id: null, epoch: null, data });
        this._drainQueue();
        return;
      }

      // Preserve RFL state coalescing while waiting behind an in-flight async upload.
      const isRflState = !!(data && data.type === 'state' && typeof data.sequence === 'number' && data.program);
      if (this._inFlight && isRflState && this._queue.length) {
        const last = this._queue[this._queue.length - 1];
        if (last.kind === 'sync' && last.data && last.data.type === 'state'
            && typeof last.data.sequence === 'number' && last.data.program) {
          last.data = data;
          return;
        }
      }

      if (!this._inFlight && !this._queue.length) {
        this._sendPortSync(data);
        return;
      }
      this._queue.push({ seq: this._nextSeq++, kind: 'sync', id: null, epoch: null, data });
      this._drainQueue();
    }
    start() {}
    close() {
      this._closed = true;
      if (this._inFlight) this._inFlight.cancelled = true;
      this._queue.length = 0;
    }
    _deliver(data) {
      if (this._closed) return;
      const ev = new MessageEvent('message', { data });
      try { this._onmessage?.call(this, ev); } catch (e) { setTimeout(() => { throw e; }); }
      this.dispatchEvent(ev);
    }
  }

  class NativeAudioWorkletNode extends NativeAudioNode {
    constructor(ctx, name, options = {}) {
      if (!(ctx instanceof NativeAudioContext)) throw new TypeError('AudioWorkletNode: not a native context');
      const descriptors = ctx.audioWorklet._processors.get(name);
      if (!descriptors) throw new DOMException(`AudioWorkletNode cannot be created: The node name '${name}' is not defined in AudioWorkletGlobalScope.`, 'InvalidStateError');
      const o = options || {};
      const nIn = o.numberOfInputs ?? 1, nOut = o.numberOfOutputs ?? 1;
      if (nIn === 0 && nOut === 0) throw new DOMException('AudioWorkletNode: no inputs and no outputs', 'NotSupportedError');
      const occ = o.outputChannelCount ? Array.from(o.outputChannelCount, (x) => x | 0) : null;
      if (occ && occ.length !== nOut) throw new DOMException('outputChannelCount does not match numberOfOutputs', 'IndexSizeError');
      const data = o.parameterData || {};
      const params = descriptors.map((d) => [String(d.name), +(d.defaultValue ?? 0), +(d.minValue ?? -3.4028234663852886e38),
        +(d.maxValue ?? 3.4028234663852886e38), d.automationRate === 'k-rate' ? 'k-rate' : 'a-rate']);
      const forProcessor = { numberOfInputs: nIn, numberOfOutputs: nOut, parameterData: data, processorOptions: o.processorOptions };
      if (occ) forProcessor.outputChannelCount = occ;
      for (const k of ['channelCount', 'channelCountMode', 'channelInterpretation']) if (o[k] !== undefined) forProcessor[k] = o[k];
      const spec = { name, numberOfInputs: nIn, numberOfOutputs: nOut, params, parameterData: data, processorOptions: JSON.stringify(enc(forProcessor, ctx)) };
      if (occ) spec.outputChannelCount = occ;
      super(ctx, 'worklet', nIn, nOut, { spec: JSON.stringify(spec) }, { count: o.channelCount ?? 2, mode: o.channelCountMode ?? 'max', interp: o.channelInterpretation ?? 'speakers' });
      this._workletName = name;
      for (const k of ['channelCount', 'channelCountMode', 'channelInterpretation']) if (o[k] !== undefined) this[k] = o[k];
      const map = new Map();
      for (const [pn, def, min, max, rate] of params) {
        const p = this._param(pn, def, min, max, rate);
        if (data[pn] !== undefined) p._v = p._clamp(+data[pn]);
        map.set(pn, p);
      }
      this.parameters = map;
      this.port = new NativeMessagePort(this);
      this._onprocessorerror = null;
      ctx._active.add(this);           // a live processor keeps its node, as in the browser
    }
    get onprocessorerror() { return this._onprocessorerror; }
    set onprocessorerror(f) { this._onprocessorerror = typeof f === 'function' ? f : null; }
    _onMessage(m) {
      if (m.k === 'm') this.port._deliver(dec(m.d));
      else if (m.k === 'processorerror') {
        console.error('[xensonar native audio] AudioWorkletProcessor error: ' + m.m);
        const ev = new ErrorEvent('processorerror', { message: m.m });
        try { this._onprocessorerror?.call(this, ev); } catch (e) { setTimeout(() => { throw e; }); }
        this.dispatchEvent(ev);
        this._ctx._active.delete(this);
      } else if (m.k === 'done') this._ctx._active.delete(this);
    }
  }

  // ------------------------------------------------------------------ media streams

  /* The bridge between the native engine and real MediaStreams lives in one hidden web view context per native
     context (made on first use, never connected to the speakers), with a small worklet that plays or captures PCM. */
  const STREAM_WORKLET = `class XenNativePcmPlayer extends AudioWorkletProcessor{constructor(){super();this.q=[];this.off=0;this.fill=0;this.primed=false;
      this.port.onmessage=e=>{this.q.push(e.data);this.fill+=e.data.length>>1;
        while(this.fill>32768&&this.q.length>1){const d=this.q.shift();this.fill-=(d.length-this.off)>>1;this.off=0}}}
    process(i,o){const L=o[0][0],R=o[0][1]||L;if(!this.primed){if(this.fill<4096)return true;this.primed=true}
      for(let k=0;k<L.length;k++){const b=this.q[0];if(!b){this.primed=false;break}L[k]=b[this.off];R[k]=b[this.off+1];this.off+=2;this.fill--;
        if(this.off>=b.length){this.q.shift();this.off=0}}return true}}
    registerProcessor('xen-native-pcm-player',XenNativePcmPlayer);
    class XenNativePcmCapture extends AudioWorkletProcessor{constructor(){super();this.n=1024;this.buf=new Float32Array(this.n*2);this.i=0;
      this.port.onmessage=e=>{if(e.data==='stop')this.stopped=true}}
    process(inputs){if(this.stopped)return false;const x=inputs[0];if(x&&x.length){const L=x[0],R=x[1]||x[0];for(let k=0;k<L.length;k++){this.buf[this.i++]=L[k];this.buf[this.i++]=R[k];
      if(this.i>=this.buf.length){this.port.postMessage(this.buf,[this.buf.buffer]);this.buf=new Float32Array(this.n*2);this.i=0}}}return true}}
    registerProcessor('xen-native-pcm-capture',XenNativePcmCapture);`;
  let streamWorkletUrl = null;
  function bridgeContext(ctx) {
    if (!ctx._bridge || ctx._bridge.closed) {
      const rc = new Real.AudioContext({ sampleRate: ctx.sampleRate, latencyHint: 'playback' });
      rc.__xenSkipDesktopTap = true;
      streamWorkletUrl = streamWorkletUrl || URL.createObjectURL(new Blob([STREAM_WORKLET], { type: 'text/javascript' }));
      // nodes reach the (muted) destination so every engine keeps pulling them
      const mute = rc.createGain();
      mute.gain.value = 0;
      mute.connect(rc.destination);
      let lastWakeAt = 0;
      const wake = (force = false) => {
        if (rc.state === 'closed') return;
        const now = performance.now();
        if (!force && now - lastWakeAt < 250) return;
        lastWakeAt = now;
        if (rc.state !== 'running') rc.resume().catch(() => {});
      };
      const ready = rc.audioWorklet.addModule(streamWorkletUrl).then(() => {
        wake(true);
        return rc;
      });
      ctx._bridge = { rc, mute, wake, ready, closed: false };
      wake(true);
      ['pointerdown', 'keydown'].forEach((t) => root.addEventListener(t, wake, { capture: true }));
    }
    return ctx._bridge;
  }

  function hasActiveBridgeNodes(ctx) {
    for (const n of ctx._active) {
      if (n instanceof NativeMediaStreamDestination || n instanceof NativeMediaStreamSource) return true;
    }
    return false;
  }
  function teardownBridge(ctx, clearRef = false) {
    const b = ctx._bridge;
    if (!b) return;
    if (clearRef) ctx._bridge = null;
    if (b.closed) return;
    b.closed = true;
    if (b.wake) {
      ['pointerdown', 'keydown'].forEach((t) => root.removeEventListener(t, b.wake, { capture: true }));
    }
    try { b.mute?.disconnect?.(); } catch (_) {}
    try { b.rc?.close?.().catch(() => {}); } catch (_) {}
  }
  function releaseBridgeIfIdle(ctx) {
    if (ctx._bridge && !ctx._bridge.closed && !hasActiveBridgeNodes(ctx)) teardownBridge(ctx, false);
  }

  class NativeMediaStreamDestination extends NativeAudioNode {
    constructor(ctx) {
      super(ctx, 'streamout', 1, 0, {}, { count: 2, mode: 'explicit' });
      this._stream = null; this._dest = null; this._player = null;
      this._pcmOutChunks = 0; this._bridgeError = null;
      this._disposed = false; this._activeSent = false; this._trackCleanups = [];
    }
    get stream() {
      if (!this._stream && !this._disposed && this._ctx._state !== 'closed' && !this._ctx._closing) {
        const b = bridgeContext(this._ctx), dest = b.rc.createMediaStreamDestination();
        this._dest = dest;
        this._stream = dest.stream;
        this._ctx._active.add(this);
        const tracks = typeof this._stream?.getAudioTracks === 'function' ? this._stream.getAudioTracks() : [];
        const stoppedTracks = new Set();
        const checkAllEnded = () => {
          const current = typeof this._stream?.getAudioTracks === 'function' ? this._stream.getAudioTracks() : tracks;
          if (!current.length || current.every(t => t.readyState === 'ended' || stoppedTracks.has(t))) {
            this._teardown();
          }
        };
        for (const track of tracks) {
          if (!track) continue;
          const onEnded = () => { stoppedTracks.add(track); checkAllEnded(); };
          if (typeof track.addEventListener === 'function') {
            track.addEventListener('ended', onEnded);
            this._trackCleanups.push(() => track.removeEventListener('ended', onEnded));
          }
          if (typeof track.stop === 'function' && !track.__xenStopWrapped) {
            const origStop = track.stop.bind(track);
            const wrappedStop = () => {
              const res = origStop();
              stoppedTracks.add(track);
              checkAllEnded();
              return res;
            };
            track.__xenStopWrapped = true;
            track.stop = wrappedStop;
            this._trackCleanups.push(() => {
              if (track.stop === wrappedStop) track.stop = origStop;
              delete track.__xenStopWrapped;
            });
          }
        }
        b.ready.then((rc) => {
          if (this._disposed || b.closed || this._ctx._state === 'closed' || this._ctx._closing || this._ctx._bridge !== b || !this._ctx._active.has(this)) return;
          this._player = new Real.AudioWorkletNode(rc, 'xen-native-pcm-player', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
          this._player.connect(dest);
          this._player.connect(b.mute);
          b.wake(true);
          this._activeSent = true;
          this._ctx._send(['prop', this._id, 'active', 1]);
        }).catch((e) => {
          this._ctx._active.delete(this);
          this._bridgeError = String(e && e.message || e);
          releaseBridgeIfIdle(this._ctx);
          console.warn('[xensonar native audio] MediaStream bridge unavailable', e);
        });
      }
      return this._stream;
    }
    _onPcm(f32) {
      if (this._disposed || !this._player) return;
      this._pcmOutChunks++;
      const b = this._ctx._bridge;
      if (b && b.rc && b.rc.state !== 'running') b.wake();
      if (this._player) this._player.port.postMessage(f32, [f32.buffer]);
    }
    _teardown() {
      if (this._disposed) return;
      this._disposed = true;
      this._ctx._active.delete(this);
      for (const cleanup of this._trackCleanups) {
        try { cleanup(); } catch (_) {}
      }
      this._trackCleanups.length = 0;
      if (this._activeSent && this._ctx._state !== 'closed' && !this._ctx._closing) {
        this._activeSent = false;
        this._ctx._send(['prop', this._id, 'active', 0]);
      }
      if (this._player) {
        const p = this._player;
        this._player = null;
        try { p.port.onmessage = null; } catch (_) {}
        try { p.port.close?.(); } catch (_) {}
        try { p.disconnect(); } catch (_) {}
      }
      this._dest = null;
      releaseBridgeIfIdle(this._ctx);
    }
    dispose() { this._teardown(); }
    close() { this._teardown(); }
  }

  class NativeMediaStreamSource extends NativeAudioNode {
    constructor(ctx, stream) {
      super(ctx, 'streamin', 0, 1, {}, { count: 2, mode: 'max' });
      this._mediaStream = stream;
      this._pcmInChunks = 0; this._bridgeError = null;
      const b = bridgeContext(ctx);
      ctx._active.add(this);
      b.ready.then((rc) => {
        if (b.closed || ctx._bridge !== b || !ctx._active.has(this)) return;
        const src = rc.createMediaStreamSource(stream);
        const cap = new Real.AudioWorkletNode(rc, 'xen-native-pcm-capture', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2, channelCountMode: 'explicit' });
        cap.connect(b.mute);
        cap.port.onmessage = (e) => {
          if (b.closed || ctx._bridge !== b || !ctx._active.has(this)) return;
          this._pcmInChunks++;
          const u = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength);
          this._ctx._send(['pcm', this._id, b64(u)]);
        };
        src.connect(cap);
        this._capture = { src, cap };
        b.wake(true);
      }).catch((e) => {
        ctx._active.delete(this);
        this._bridgeError = String(e && e.message || e);
        releaseBridgeIfIdle(ctx);
        console.warn('[xensonar native audio] MediaStream bridge unavailable', e);
      });
    }
    disconnect(...args) {
      super.disconnect(...args);
      // Multitrack finish() stops the tracks before disconnecting. A manual track.stop()
      // does not fire 'ended'. Release the muted worklet graph and its permanent PCM feed.
      if (this._mediaStream.getAudioTracks().every(t => t.readyState === 'ended')) this._stopCapture();
    }
    _stopCapture() {
      this._ctx._active.delete(this);
      if (this._capture) {
        const { src, cap } = this._capture;
        this._capture = null;
        try { cap.port.onmessage = null; } catch (_) {}
        try { cap.port.postMessage('stop'); } catch (_) {}
        try { cap.port.close?.(); } catch (_) {}
        try { src.disconnect(); } catch (_) {}
        try { cap.disconnect(); } catch (_) {}
      }
      releaseBridgeIfIdle(this._ctx);
    }
    get mediaStream() { return this._mediaStream; }
  }

  // wall clock in ms with sub-ms resolution, comparable with the shell's (both read the system clock)
  const wallNow = () => (performance.timeOrigin || 0) + performance.now();

  class NativeAudioContext extends EventTarget {
    constructor(options = {}, transport = null) {
      super();
      this._transport = transport || root.__xenNativeAudioTransport;
      if (!this._transport) throw new Error('native audio transport missing');
      this._cid = nextContextId++;
      this._nextId = 1;
      this._nextBlobId = 1;
      this._bufferEntries = new WeakMap();
      this._bufferEntriesById = new Map();
      this._comparisonCopies = new Map();
      this._comparisonBytes = 0;
      this._queue = []; this._flushPending = false; this._flushGen = 0; this._coalesceTimer = 0;
      this._closing = false; this._closePromise = null;
      this._pendingPortState = new Map();
      this._pendingParam = new Map();
      this._pendingCancelHold = new Map();
      this._attackSent = false;
      this._live = new Map();
      this._nodes = new Map();          // id -> WeakRef(node) for events
      this._wavePreviews = new Map();   // id -> { id, released, failed, onError, preview }
      this._unsubUploadError = typeof this._transport.onUploadError === 'function'
        ? this._transport.onUploadError((err) => this._onUploadError(err))
        : null;
      const info = this._transport.open(this._cid, {
        sampleRate: options.sampleRate || 0, latencyHint: options.latencyHint || 'interactive', channels: 2,
      }) || {};
      this._sampleRate = info.sampleRate || options.sampleRate || 48000;
      this._baseLatency = info.baseLatency ?? 128 / this._sampleRate;
      this._worklets = !!info.worklets;
      this._active = new Set();
      this.__xenNative = true;
      this._outputLatency = info.outputLatency ?? 0;
      this._clockFrames = 0; this._clockPerf = performance.now(); this._clockRunning = false;
      this._clockWall = null; this._clockStalled = false; this._clockSeq = 0;
      this._lastTimeFrame = 0; this._lastSmoothFrame = 0; this._prevClockFrames = -1; this._clockLagStreak = 0;
      this._clockDiag = { ipcStalls: 0, engineStalls: 0, resyncs: 0, maxTickGapMs: 0, lastTickPerf: 0, ipcStalledNow: false };
      this._pllFrame = 0; this._pllPerf = this._clockPerf; this._pllValid = false;
      this._state = 'suspended';
      this.onstatechange = null;
      this.destination = new NativeDestination(this, info.channels || 2);
      contexts.set(this._cid, this);
      this.audioWorklet = new NativeAudioWorklet(this);
      this.listener = null;
      if (info.autoStart !== false) Promise.resolve().then(() => this.resume());
    }
    _onUploadError(err) {
      if (!err || err.cid !== this._cid) return;
      const affected = [err.id];
      if (Array.isArray(err.abortedIds)) {
        for (const item of err.abortedIds) {
          const aid = (item && typeof item === 'object') ? item.id : item;
          if (aid != null && !affected.includes(aid)) affected.push(aid);
        }
      }
      for (const id of affected) {
        this._forgetCopy(id);
        const bufEntry = this._bufferEntriesById.get(id);
        if (bufEntry) bufEntry.uploadedRev = 0;
        const entry = this._wavePreviews.get(id);
        if (entry) {
          this._wavePreviews.delete(id);
          entry.failed = true;
          entry.released = true;
          try { registry?.unregister(entry.preview); } catch (_) {}
          this._transport.releaseResource?.(this._cid, id);
          if (typeof entry.onError === 'function') {
            try { entry.onError({ ...err, id, previewFailed: true }); } catch (_) {}
          }
        }
      }
    }
    _send(cmd, coalescible = false) {
      if (this._closing || this._state === 'closed') return;
      const op = cmd[0];
      if (op === 'create' && cmd[2] === 'destination') return;
      let isContinuous = coalescible;
      if (op === 'param') {
        const key = cmd[1] + '\0' + cmd[2];
        const method = cmd[3];
        // A scheduled target is a timeline breakpoint, even if the command reaches C++ late.
        // Only a matching live cancelAndHold pair may use the 15 ms drag window below.
        if (method === 'setTarget') {
          const hold = this._queue[this._pendingCancelHold.get(key)];
          if (!this._transport.stamps || (cmd[5] > this.currentTime && hold?.[4] !== cmd[5])) cmd[7] = true;
        }
        if ((method === 'setTarget' && !cmd[7]) || method === 'set') {
          isContinuous = true;
          const idx = this._pendingParam.get(key);
          if (idx !== undefined && this._queue[idx] && this._queue[idx][0] === 'param'
              && this._queue[idx][1] === cmd[1] && this._queue[idx][2] === cmd[2]
              && this._queue[idx][3] === method) {
            this._queue[idx] = cmd;
            return;
          }
          this._pendingParam.set(key, this._queue.length);
        } else if (method === 'cancelAndHold' && this._transport.stamps && cmd[4] <= this.currentTime + 0.015) {
          // Live EQ/Pan/RFL retune pattern: cancelAndHoldAtTime(now) + setTargetAtTime(v, now, tc).
          // Coalesce repeated live pairs within the 6ms bouncer so pointermove knob/RFL drags never flood IPC.
          isContinuous = true;
          const cIdx = this._pendingCancelHold.get(key);
          const pIdx = this._pendingParam.get(key);
          if (cIdx !== undefined && this._queue[cIdx] && this._queue[cIdx][0] === 'param'
              && this._queue[cIdx][1] === cmd[1] && this._queue[cIdx][2] === cmd[2]
              && this._queue[cIdx][3] === 'cancelAndHold') {
            this._queue[cIdx] = cmd;
            if (pIdx !== undefined && pIdx > cIdx) {
              this._queue[pIdx] = null;
              this._queueHasNulls = true;
              this._pendingParam.delete(key);
            }
            return;
          }
          this._pendingCancelHold.set(key, this._queue.length);
          this._pendingParam.delete(key);
        } else {
          // Ramps, curves, cancels, setValueAtTime establish timeline breakpoints: never coalesce past them.
          this._pendingParam.delete(key);
          this._pendingCancelHold.delete(key);
        }
      } else if (op === 'analyse' || op === 'release') {
        isContinuous = true;
      }
      this._queue.push(cmd);
      // Live bouncer coalescing: continuous mouse/modulation traffic coalesces over 6ms instead of
      // flooding WebKitGTK IPC at raw 250-1000Hz pointer rates. Any immediate/note command cancels the
      // coalesce timer and flushes on the next microtask with 0ms added latency.
      if (this._transport.stamps && isContinuous && !this._flushPending) {
        if (!this._coalesceTimer) {
          this._coalesceTimer = setTimeout(() => { this._coalesceTimer = 0; this._flush(); }, 6);
        }
        return;
      }
      if (this._coalesceTimer) { clearTimeout(this._coalesceTimer); this._coalesceTimer = 0; }
      if (!this._flushPending) {
        this._flushPending = true;
        const gen = ++this._flushGen;
        queueMicrotask(() => { if (this._flushPending && this._flushGen === gen) this._flush(); });
      }
    }
    _flush() {
      if (this._coalesceTimer) { clearTimeout(this._coalesceTimer); this._coalesceTimer = 0; }
      this._flushPending = false;
      this._flushGen++;
      if (!this._queue.length) return;
      const raw = this._queue; this._queue = [];
      const q = this._queueHasNulls ? raw.filter(Boolean) : raw;
      this._queueHasNulls = false;
      this._pendingPortState.clear();
      this._pendingParam.clear();
      this._pendingCancelHold.clear();
      if (!q.length) return;
      // live transport: batch carries page clock + wall time so xg_engine shifts late batches instead of dropping notes
      // skip stamping while suspended, before the first clock, or on one-time module compile batches
      if (this._transport.stamps && this._state === 'running' && this._clockFrames > 0
          && !q.some((c) => c[0] === 'module')) {
        q.unshift(['stamp', this._clockFrame(), wallNow()]);
      }
      const meta = extractBatchMeta(q);
      this._transport.post(this._cid, JSON.stringify(q), meta);
    }
    _encodeFloat32Curve(f32) {
      // Curves >= 256 floats (1 KiB) bypass JSON float serialization via binary Float32 blob sideband
      // when the active transport provides synchronous uploadBlob (offline recorder / A/B transports stay JSON).
      if (f32 && f32.length >= 256 && this._transport && typeof this._transport.uploadBlob === 'function') {
        const bid = this._nextBlobId++;
        const u8 = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength);
        if (this._transport.uploadBlob(this._cid, bid, u8)) {
          return { $f32blob: bid, byteOffset: 0, length: f32.length };
        }
      }
      return floatArray(f32);
    }
    _forgetCopy(id) {
      const copy = this._comparisonCopies.get(id);
      if (copy) {
        this._comparisonBytes -= copy.bytes;
        this._comparisonCopies.delete(id);
      }
    }
    sealBuffer(b, rev) { return sealAudioBuffer(b, rev); }
    touchBuffer(b) { return touchAudioBuffer(b); }
    _bufferId(b) {
      let e = this._bufferEntries.get(b);
      if (!e) {
        e = { id: this._nextId++, uploadedRev: 0 };
        this._bufferEntries.set(b, e);
        this._bufferEntriesById.set(e.id, e);
        registry?.register(b, { cid: this._cid, id: e.id });
      }
      const sealedRev = getSealedBufferRev(b);
      if (sealedRev > 0) {
        if (e.uploadedRev === sealedRev) return e.id;
        const chans = Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c));
        this._forgetCopy(e.id);
        this._flush();
        this._transport.upload(this._cid, e.id, b.sampleRate, b.length, chans);
        e.uploadedRev = sealedRev;
        return e.id;
      }
      const chans = Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c));
      const prev = this._comparisonCopies.get(e.id);
      if (sameWords(prev?.words, chans)) return e.id;
      this._forgetCopy(e.id);
      const bytes = b.length * b.numberOfChannels * 4;
      this._flush();
      this._transport.upload(this._cid, e.id, b.sampleRate, b.length, chans);
      if (bytes <= snapshotBudget) {
        while (this._comparisonBytes + bytes > snapshotBudget)
          this._forgetCopy(this._comparisonCopies.keys().next().value);
        const words = chans.map(d => new Uint32Array(d.buffer, d.byteOffset, d.length).slice());
        this._comparisonCopies.set(e.id, { bytes, words });
        this._comparisonBytes += bytes;
      }
      return e.id;
    }
    _event(e) {
      if (e.type === 'clock') {
        if (typeof e.frames !== 'number' || !Number.isFinite(e.frames) || e.frames < 0) return;
        if (typeof e.seq === 'number' && Number.isFinite(e.seq) && e.seq > 0) {
          if (e.seq < this._clockSeq) return;
          this._clockSeq = e.seq;
        }
        const perfNow = performance.now();
        const age = Number.isFinite(e.ageMs) ? Math.min(25, Math.max(0, e.ageMs)) : 0;
        const wasRunning = this._clockRunning;
        const wasStalled = this._clockStalled;
        const prevFrames = this._prevClockFrames;
        if (wasRunning && !wasStalled && this._clockDiag.lastTickPerf > 0) {
          const gapMs = Math.max(0, perfNow - this._clockDiag.lastTickPerf);
          if (gapMs > this._clockDiag.maxTickGapMs) this._clockDiag.maxTickGapMs = gapMs;
        }
        this._clockDiag.lastTickPerf = perfNow;
        this._clockDiag.ipcStalledNow = false;
        this._prevClockFrames = e.frames;
        this._clockFrames = e.frames;
        this._clockPerf = perfNow - age;
        this._clockWall = typeof e.wall === 'number' && Number.isFinite(e.wall) ? e.wall : null;
        const incomingRunning = e.running !== false;
        const inGrace = this._stateTransitionUntil > 0 && perfNow < this._stateTransitionUntil;
        if (inGrace && typeof this._desiredRunning === 'boolean' && incomingRunning !== this._desiredRunning) {
          // Ignore delayed pre-suspend/pre-resume clock ticks emitted before C++ processed the state change.
          return;
        }
        if (typeof this._desiredRunning === 'boolean' && incomingRunning === this._desiredRunning) {
          this._stateTransitionUntil = 0;
        }
        this._clockRunning = incomingRunning;
        const isStalled = this._clockRunning && e.stalled === true;
        this._clockStalled = isStalled;
        if (isStalled) {
          if (!wasStalled) this._clockDiag.engineStalls++;
          this._clockWall = null;
          this._clockLagStreak = 0;
          this._pllFrame = e.frames;
          this._pllPerf = perfNow;
          this._pllValid = true;
          if (e.frames > this._lastTimeFrame) this._lastTimeFrame = e.frames;
          if (e.frames > this._lastSmoothFrame) this._lastSmoothFrame = e.frames;
          root.__xenNativeAudioPressure = 0;
          return;
        }
        // Phase-locked loop (PLL) anchor: smoothly tracks the native audio clock across 32ms IPC ticks without
        // snapping or stalling against WebKitGTK's 1ms performance.now() quantization or PipeWire/ALSA block jitter.
        let elapsedMs = age;
        if (wasRunning && !wasStalled && this._clockWall != null && typeof performance.timeOrigin === 'number') {
          const w = wallNow() - this._clockWall;
          if (w > -25 && w < 1500) elapsedMs = Math.max(0, w);
        }
        const measuredNow = e.frames + elapsedMs * this._sampleRate / 1000;
        // Monotonicity self-healing guard (FLUID-01): if _lastTimeFrame was ever latched ahead of the live
        // advancing engine (>0.15s ahead for 3 consecutive advancing ticks), resync to the live engine clock so
        // time-based schedulers (RFL, drums, bass, particles) can never freeze after a stall or device reopen.
        if (this._clockRunning && (this._lastTimeFrame - measuredNow) > this._sampleRate * 0.15) {
          if (prevFrames >= 0 && e.frames > prevFrames) {
            this._clockLagStreak = (this._clockLagStreak || 0) + 1;
            if (this._clockLagStreak >= 3) {
              const resyncFrame = Math.floor(measuredNow / 128) * 128;
              console.warn('[xensonar native audio] clock resync: lastTimeFrame=' + this._lastTimeFrame + ' ahead of live engine=' + measuredNow);
              this._lastTimeFrame = resyncFrame;
              this._lastSmoothFrame = measuredNow;
              this._pllFrame = measuredNow;
              this._pllPerf = perfNow;
              this._pllValid = true;
              this._clockLagStreak = 0;
              this._clockDiag.resyncs++;
            }
          }
        } else {
          this._clockLagStreak = 0;
        }
        if (!this._clockRunning) {
          this._pllFrame = e.frames;
          this._pllPerf = perfNow;
          this._pllValid = true;
          if (e.frames > this._lastTimeFrame) this._lastTimeFrame = e.frames;
          if (e.frames > (this._lastSmoothFrame || 0)) this._lastSmoothFrame = e.frames;
        } else if (!this._pllValid || !wasRunning || wasStalled) {
          this._pllFrame = measuredNow;
          this._pllPerf = perfNow;
          this._pllValid = true;
          if (e.frames > this._lastTimeFrame) this._lastTimeFrame = e.frames;
          if (measuredNow > (this._lastSmoothFrame || 0)) this._lastSmoothFrame = measuredNow;
        } else {
          const predictedNow = this._pllFrame + Math.max(0, perfNow - this._pllPerf) * this._sampleRate / 1000;
          const err = measuredNow - predictedNow;
          if (Math.abs(err) > this._sampleRate * 0.04) {
            this._pllFrame = measuredNow;
            if (e.frames > this._lastTimeFrame) this._lastTimeFrame = e.frames;
          } else {
            this._pllFrame = predictedNow + err * 0.14;
          }
          this._pllPerf = perfNow;
        }
        if (typeof e.pressure === 'number' && Number.isFinite(e.pressure)) {
          root.__xenNativeAudioPressure = this._clockRunning ? Math.max(0, Math.min(1, e.pressure)) : 0;
        } else if (!this._clockRunning) {
          root.__xenNativeAudioPressure = 0;
        }
        return;
      }
      const ref = this._nodes.get(e.node);
      if (e.type === 'ended') {
        const n = this._live.get(e.node);
        if (n) n._ended();
      } else if (e.type === 'analyser') {
        const n = ref?.deref?.();
        n?._onSnapshot?.(e.data);
      } else if (e.type === 'pcm') {
        ref?.deref?.()?._onPcm?.(e.data);
      } else if (e.type === 'message') {
        let m;
        try { m = JSON.parse(e.text); } catch (_) { return; }
        if (m.k === 'log') { (m.l >= 2 ? console.error : m.l === 1 ? console.warn : console.log)('[AudioWorklet] ' + m.m); return; }
        if (m.k === 'moduleerror') { console.error('[xensonar native audio] AudioWorklet module failed: ' + m.m); return; }
        const n = ref?.deref?.();
        if (n && n._onMessage) n._onMessage(m);
        else for (const w of this._active) if (w._id === e.node) { w._onMessage(m); break; }
      } else if (e.type === 'reduction') {
        const n = ref?.deref?.(); if (n) n._reduction = e.value;
      }
    }
    _track(node) { this._nodes.set(node._id, new WeakRef(node)); return node; }
    get sampleRate() { return this._sampleRate; }
    _clockFrame() {
      let f = this._clockFrames;
      if (this._clockRunning && this._state === 'running') {
        if (this._clockStalled) {
          if (f < this._lastTimeFrame) f = this._lastTimeFrame;
          return f;
        }
        const perfNow = performance.now();
        const hasWallAnchor = this._clockWall != null && typeof performance.timeOrigin === 'number';
        // FLUID-01: When wall-anchored and the native engine has not signaled a callback stall,
        // continue smooth extrapolation up to 1200ms across transient WebView IPC pauses so
        // musical schedulers do not stall at 400ms. Keep the strict 20ms bound without a wall anchor.
        const capMs = hasWallAnchor ? 1200 : 20;
        const sinceTickMs = Math.max(0, perfNow - this._clockPerf);
        if (hasWallAnchor && sinceTickMs > 150 && !this._clockDiag.ipcStalledNow) {
          this._clockDiag.ipcStalledNow = true;
          this._clockDiag.ipcStalls++;
        }
        const maxFrame = this._clockFrames + capMs * this._sampleRate / 1000;
        if (this._pllValid) {
          f = Math.min(maxFrame, this._pllFrame + Math.max(0, perfNow - this._pllPerf) * this._sampleRate / 1000);
        } else {
          const ms = Math.min(sinceTickMs, capMs);
          f += ms * this._sampleRate / 1000;
        }
        if (f < this._lastTimeFrame) f = this._lastTimeFrame;
      }
      return f;
    }
    get currentTime() {
      let f = this._clockFrame();
      if (this._clockRunning && this._state === 'running') {
        f = Math.floor(f / 128) * 128;
        if (f < this._lastTimeFrame) f = this._lastTimeFrame;
        else this._lastTimeFrame = f;
      }
      return f / this._sampleRate;
    }
    get state() { return this._state; }
    get baseLatency() { return this._baseLatency; }
    get outputLatency() { return this._outputLatency; }
    get renderQuantumSize() { return 128; }
    _setState(s) {
      if (this._state === s) return;
      this._state = s;
      const ev = new Event('statechange');
      try { this.onstatechange?.(ev); } catch (e) { setTimeout(() => { throw e; }); }
      this.dispatchEvent(ev);
    }
    resume() {
      if (this._state === 'closed' || this._closing) return Promise.reject(new DOMException('context is closed', 'InvalidStateError'));
      if (this._state === 'running') return Promise.resolve();
      this._desiredRunning = true;
      this._stateTransitionUntil = performance.now() + 250;
      return Promise.resolve(this._transport.resume?.(this._cid)).then(() => this._setState('running'));
    }
    suspend() {
      if (this._state === 'closed' || this._closing) return Promise.reject(new DOMException('context is closed', 'InvalidStateError'));
      this._desiredRunning = false;
      this._stateTransitionUntil = performance.now() + 250;
      this._pllValid = false;
      this._clockRunning = false;
      this._clockStalled = false;
      this._clockWall = null;
      this._clockDiag.ipcStalledNow = false;
      return Promise.resolve(this._transport.suspend?.(this._cid)).then(() => this._setState('suspended'));
    }
    close() {
      if (this._closePromise) return this._closePromise;
      if (this._state === 'closed') {
        this._closePromise = Promise.resolve();
        return this._closePromise;
      }
      this._closing = true;
      if (this._coalesceTimer) { clearTimeout(this._coalesceTimer); this._coalesceTimer = 0; }
      this._flush();
      for (const n of [...this._active]) {
        try { n._teardown?.(); } catch (_) {}
        try { n._stopCapture?.(); } catch (_) {}
        const port = n && (n.port || n._port);
        if (port) {
          try { port.onmessage = null; } catch (_) {}
          try { port.close?.(); } catch (_) {}
        }
      }
      teardownBridge(this, true);
      this._active.clear();
      this._live.clear();
      this._nodes.clear();
      if (this._unsubUploadError) {
        try { this._unsubUploadError(); } catch (_) {}
        this._unsubUploadError = null;
      }
      for (const entry of this._wavePreviews.values()) {
        entry.released = true;
        try { registry?.unregister(entry.preview); } catch (_) {}
      }
      this._wavePreviews.clear();
      this._bufferEntriesById.clear();
      this._comparisonCopies.clear();
      this._comparisonBytes = 0;
      this._pllValid = false;
      this._clockRunning = false;
      this._clockStalled = false;
      this._clockWall = null;
      this._clockDiag.ipcStalledNow = false;
      this._closePromise = Promise.resolve(this._transport.close(this._cid)).then(() => {
        contexts.delete(this._cid);
        let anyRunning = false;
        for (const c of contexts.values()) {
          if (c._clockRunning && c._state === 'running') { anyRunning = true; break; }
        }
        if (!anyRunning) root.__xenNativeAudioPressure = 0;
        this._setState('closed');
      });
      return this._closePromise;
    }
    getOutputTimestamp() {
      let f = this._clockFrame();
      if (this._clockRunning && this._state === 'running') {
        if (f < (this._lastSmoothFrame || 0)) f = this._lastSmoothFrame;
        else this._lastSmoothFrame = f;
      }
      const smoothSec = f / this._sampleRate;
      return { contextTime: Math.max(0, smoothSec - (this._outputLatency || 0)), performanceTime: performance.now() };
    }
    getClockHealth() {
      const perfNow = performance.now();
      const deviceSec = this._clockFrames / this._sampleRate;
      const transportSec = this._lastTimeFrame / this._sampleRate;
      const presentationSec = Math.max(0, (this._lastSmoothFrame || this._lastTimeFrame) / this._sampleRate - (this._outputLatency || 0));
      const ipcGapMs = this._clockDiag.lastTickPerf > 0 ? Math.max(0, perfNow - this._clockDiag.lastTickPerf) : 0;
      return {
        deviceSec,
        transportSec,
        presentationSec,
        running: this._clockRunning && this._state === 'running',
        stalled: this._clockStalled,
        ipcStalled: this._clockDiag.ipcStalledNow,
        ipcGapMs,
        maxTickGapMs: this._clockDiag.maxTickGapMs,
        ipcStalls: this._clockDiag.ipcStalls,
        engineStalls: this._clockDiag.engineStalls,
        resyncs: this._clockDiag.resyncs,
      };
    }

    createGain() { return this._track(new NativeGainNode(this)); }
    createOscillator() { return this._track(new NativeOscillatorNode(this)); }
    createConstantSource() { return this._track(new NativeConstantSourceNode(this)); }
    // Private Wave Editor API. The transport synchronously acquires the PCM.
    // Every version has its own ID so an earlier bind cannot resolve to a later upload.
    _prepareWavePreview(channels, sampleRate, opts = null) {
      if (this.state === 'closed' || this._closing) throw new DOMException('context is closed', 'InvalidStateError');
      const length = channels[0]?.length;
      if (!length || channels.length > 2 || !Number.isFinite(sampleRate) || sampleRate <= 0 ||
          channels.some(c => !(c instanceof Float32Array) || c.length !== length))
        throw new TypeError('Invalid Wave preview');
      const id = this._nextId++;
      this._flush();
      this._transport.upload(this._cid, id, sampleRate, length, channels);
      const entry = {
        id,
        released: false,
        failed: false,
        onError: opts && typeof opts.onError === 'function' ? opts.onError : null,
        preview: null,
      };
      const preview = {
        id,
        duration: length / sampleRate,
        get failed() { return entry.failed; },
        get released() { return entry.released; },
        createSource: () => {
          if (entry.failed) throw new DOMException('Preview upload failed', 'InvalidStateError');
          if (entry.released || this.state === 'closed' || this._closing) throw new DOMException('Preview expired', 'InvalidStateError');
          const source = this.createBufferSource();
          if (this._queue.length > 0 && this._transport.isResourcePending?.(this._cid, id)) this._flush();
          this._send(['prop', source._id, 'buffer', id]);
          return source;
        },
        dispose: () => {
          if (entry.released) return;
          entry.released = true;
          this._wavePreviews.delete(id);
          try { registry?.unregister(preview); } catch (_) {}
          if (this.state !== 'closed' && !this._closing) {
            this._send(['release', id]);
            this._flush();
            this._transport.releaseResource?.(this._cid, id);
          }
        },
      };
      entry.preview = preview;
      this._wavePreviews.set(id, entry);
      registry?.register(preview, { cid: this._cid, id }, preview);
      return preview;
    }
    createBufferSource() { return this._track(new NativeBufferSourceNode(this)); }
    createBiquadFilter() { return this._track(new NativeBiquadFilterNode(this)); }
    createDelay(max = 1) { return this._track(new NativeDelayNode(this, { maxDelayTime: max })); }
    createStereoPanner() { return this._track(new NativeStereoPannerNode(this)); }
    createWaveShaper() { return this._track(new NativeWaveShaperNode(this)); }
    createDynamicsCompressor() { return this._track(new NativeDynamicsCompressorNode(this)); }
    createChannelSplitter(n = 6) { return this._track(new NativeChannelSplitterNode(this, { numberOfOutputs: n })); }
    createChannelMerger(n = 6) { return this._track(new NativeChannelMergerNode(this, { numberOfInputs: n })); }
    createAnalyser() { return this._track(new NativeAnalyserNode(this)); }
    createConvolver() { return this._track(new NativeConvolverNode(this)); }
    createPeriodicWave(real, imag, o = {}) { return new NativePeriodicWave(this, real, imag, o.disableNormalization); }
    createBuffer(ch, len, sr) { return new AudioBuffer({ numberOfChannels: ch, length: len, sampleRate: sr }); }
    decodeAudioData(data, ok, err) {
      const targetSr = this._sampleRate;
      const webFallback = (buf) => {
        const ab = ArrayBuffer.isView(buf)
          ? buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
          : buf;
        const off = new Real.OfflineAudioContext(1, 1, targetSr);
        return off.decodeAudioData(ab).then((decoded) => sealAudioBuffer(decoded, 1));
      };
      const besselI0 = (x) => {
        let sum = 1, term = 1;
        const halfX = x * 0.5;
        for (let k = 1; k <= 20; k++) {
          term *= (halfX / k);
          const t2 = term * term;
          sum += t2;
          if (t2 < sum * 1e-12) break;
        }
        return sum;
      };
      // P06c: Bounded, DC-normalized Kaiser-windowed sinc polyphase low-pass resampler for downsampling
      // (prevents ultrasonic aliasing on 96/192 kHz -> 44.1/48 kHz studio imports; >= 60 dB alias attenuation).
      const resampleDownsampleSinc = (src, srcSr, dstSr) => {
        const srcLen = src.length;
        const dstLen = Math.max(1, Math.round((srcLen * dstSr) / srcSr));
        const out = new Float32Array(dstLen);
        if (srcLen === 0) return out;
        const ratio = srcSr / dstSr;
        const cutoff = 0.45 / ratio;
        const beta = 8.5;
        const invI0Beta = 1 / besselI0(beta);
        const halfWidth = Math.min(192, Math.max(16, Math.ceil(16 * ratio)));
        const taps = halfWidth * 2;
        const PHASES = 128;
        const table = new Float32Array((PHASES + 1) * taps);
        const twoPiFc = 2 * Math.PI * cutoff;
        for (let p = 0; p <= PHASES; p++) {
          const frac = p / PHASES;
          const base = p * taps;
          let sum = 0;
          for (let k = 0; k < taps; k++) {
            const dx = (k - halfWidth + 1) - frac;
            const u = dx / halfWidth;
            let w = 0;
            if (Math.abs(u) < 1) {
              const sinc = Math.abs(dx) < 1e-12 ? (2 * cutoff) : (Math.sin(twoPiFc * dx) / (Math.PI * dx));
              w = sinc * besselI0(beta * Math.sqrt(Math.max(0, 1 - u * u))) * invI0Beta;
            }
            table[base + k] = w;
            sum += w;
          }
          const invSum = sum !== 0 ? (1 / sum) : 1;
          for (let k = 0; k < taps; k++) table[base + k] *= invSum;
        }
        const last = srcLen - 1;
        for (let i = 0; i < dstLen; i++) {
          const pos = i * ratio;
          const idx = Math.floor(pos);
          const frac = pos - idx;
          const pScaled = frac * PHASES;
          const p0 = Math.floor(pScaled);
          const pf = pScaled - p0;
          const b0 = p0 * taps;
          const b1 = (p0 + 1) * taps;
          const start = idx - halfWidth + 1;
          let acc = 0;
          if (start >= 0 && start + taps - 1 <= last) {
            for (let k = 0; k < taps; k++) {
              const w = table[b0 + k] + pf * (table[b1 + k] - table[b0 + k]);
              acc += src[start + k] * w;
            }
          } else {
            for (let k = 0; k < taps; k++) {
              const si = start + k;
              const clamped = si < 0 ? 0 : (si > last ? last : si);
              const w = table[b0 + k] + pf * (table[b1 + k] - table[b0 + k]);
              acc += src[clamped] * w;
            }
          }
          out[i] = acc;
        }
        return out;
      };
      const resampleCubic = (src, srcSr, dstSr) => {
        const srcLen = src.length;
        const dstLen = Math.max(1, Math.round((srcLen * dstSr) / srcSr));
        const out = new Float32Array(dstLen);
        const ratio = srcSr / dstSr;
        const last = srcLen - 1;
        for (let i = 0; i < dstLen; i++) {
          const pos = i * ratio;
          const idx = Math.floor(pos);
          const t = pos - idx;
          const s0 = src[idx > 0 ? idx - 1 : 0];
          const s1 = src[idx <= last ? idx : last];
          const s2 = src[idx + 1 <= last ? idx + 1 : last];
          const s3 = src[idx + 2 <= last ? idx + 2 : last];
          const a0 = -0.5 * s0 + 1.5 * s1 - 1.5 * s2 + 0.5 * s3;
          const a1 = s0 - 2.5 * s1 + 2.0 * s2 - 0.5 * s3;
          const a2 = -0.5 * s0 + 0.5 * s2;
          out[i] = ((a0 * t + a1) * t + a2) * t + s1;
        }
        return out;
      };
      const resampleChannel = (src, srcSr, dstSr) => (srcSr > dstSr
        ? resampleDownsampleSinc(src, srcSr, dstSr)
        : resampleCubic(src, srcSr, dstSr));
      const desk = root.__XenDesktop;
      let p;
      if (desk && desk.isDesktop && typeof desk.decodeAudio === 'function' && data && data.byteLength >= 12) {
        // fetch() does not detach ArrayBuffers, so keep data uncloned on the native fast path to avoid doubling
        // peak RAM on multi-hundred-MB WAV/FLAC imports; only normalize views if webFallback runs.
        p = Promise.resolve().then(() => desk.decodeAudio(data)).then((decRes) => {
          if (decRes && Array.isArray(decRes.channels) && decRes.channels.length >= 1 && decRes.frames > 0 && decRes.sampleRate > 0) {
            const numCh = decRes.channels.length;
            const sameRate = Math.abs(decRes.sampleRate - targetSr) < 0.5;
            const outLen = sameRate ? decRes.frames : Math.max(1, Math.round((decRes.frames * targetSr) / decRes.sampleRate));
            const abuf = this.createBuffer(numCh, outLen, targetSr);
            for (let c = 0; c < numCh; c++) {
              const ch = decRes.channels[c];
              abuf.getChannelData(c).set(sameRate ? ch : resampleChannel(ch, decRes.sampleRate, targetSr));
            }
            return sealAudioBuffer(abuf, 1);
          }
          return webFallback(data);
        }, () => webFallback(data));
      } else {
        p = webFallback(data);
      }
      if (ok || err) p.then((b) => ok?.(b), (e) => err?.(e));
      return p;
    }
    createMediaStreamDestination() { return this._track(new NativeMediaStreamDestination(this)); }
    createMediaStreamSource(s) {
      if (!s || typeof s.getAudioTracks !== 'function' || !s.getAudioTracks().length) throw new DOMException('MediaStream has no audio track', 'InvalidStateError');
      return this._track(new NativeMediaStreamSource(this, s));
    }
    createScriptProcessor() { return unsupported('createScriptProcessor'); }
  }

  function unsupported(what) {
    const msg = what + ' is not available in the native engine yet';
    try { console.warn('[xensonar native audio] ' + msg); } catch (_) {}
    throw new DOMException(msg, 'NotSupportedError');
  }

  // ------------------------------------------------------------------ record transport (A/B tests)

  function createRecordTransport() {
    const log = [];
    return {
      log,
      open: (cid, o) => ({ sampleRate: o.sampleRate || 48000, autoStart: false, worklets: true }),
      post: (cid, text) => { for (const c of JSON.parse(text)) log.push(c); },
      upload: (cid, id, sr, length, chans) => { log.push(['buffer', id, sr, length, chans.map((c) => floatArray(c))]); },
      close: () => {},
    };
  }

  // ------------------------------------------------------------------ install

  const shim = {
    NativeAudioContext, NativeAudioNode, NativeAudioParam, NativeScheduledSource, NativeAudioWorkletNode, createRecordTransport, contexts,
    encodeMessage: (v) => JSON.stringify(enc(v)), decodeMessage: (t) => dec(JSON.parse(t)), trackWebAssembly,
    Real,
    /* events from the shell: [{ctx, type:'clock'|'ended'|'analyser'|'reduction'|'latency', ...}] */
    dispatch(events) {
      for (const e of events) {
        if (e.type === 'latency') {
          if (root.__xenNativeAudioInfo) {
            if (Number.isFinite(e.outputLatency)) root.__xenNativeAudioInfo.outputLatency = e.outputLatency;
            if (Number.isFinite(e.sampleRate) && e.sampleRate >= 3000) root.__xenNativeAudioInfo.sampleRate = e.sampleRate;
          }
          for (const c of contexts.values()) {
            if (Number.isFinite(e.outputLatency)) c._outputLatency = e.outputLatency;
            if (Number.isFinite(e.baseLatency)) c._baseLatency = e.baseLatency;
          }
          continue;
        }
        const c = contexts.get(e.ctx);
        if (!c) continue;
        if (e.s !== undefined && c._transport && c._transport.session && e.s !== c._transport.session) continue;
        c._event(e);
      }
    },
    install() {
      if (!root.__xenNativeAudioTransport) return false;
      const NativeCtor = function AudioContext(options) {
        if (!new.target) throw new TypeError("Failed to construct 'AudioContext': Please use the 'new' operator");
        return new NativeAudioContext(options || {});
      };
      NativeCtor.prototype = NativeAudioContext.prototype;
      root.AudioContext = NativeCtor;
      root.webkitAudioContext = NativeCtor;
      // instanceof checks against the web view classes also accept native objects, without poisoning subclasses
      // (e.g. OfflineAudioContext inherits from BaseAudioContext and must NOT match a live NativeAudioContext).
      const also = (Ctor, Native) => {
        if (!Ctor) return;
        const orig = Function.prototype[Symbol.hasInstance];
        try {
          Object.defineProperty(Ctor, Symbol.hasInstance, {
            value(o) { return (this === Ctor && o instanceof Native) || orig.call(this, o); },
            configurable: true,
          });
        } catch {}
      };
      also(root.AudioNode, NativeAudioNode);
      also(root.AudioParam, NativeAudioParam);
      also(root.AudioScheduledSourceNode, NativeScheduledSource);
      also(root.BaseAudioContext, NativeAudioContext);
      also(Real.AudioContext, NativeAudioContext);
      // Concrete Web Audio node classes: critical for RFL janitor (Dbe: instanceof GainNode / StereoPannerNode /
      // BiquadFilterNode) and destination guard (xrg-guard: instanceof GainNode).
      also(root.AudioDestinationNode, NativeDestination);
      also(root.GainNode, NativeGainNode);
      also(root.OscillatorNode, NativeOscillatorNode);
      also(root.ConstantSourceNode, NativeConstantSourceNode);
      also(root.AudioBufferSourceNode, NativeBufferSourceNode);
      also(root.BiquadFilterNode, NativeBiquadFilterNode);
      also(root.DelayNode, NativeDelayNode);
      also(root.StereoPannerNode, NativeStereoPannerNode);
      also(root.WaveShaperNode, NativeWaveShaperNode);
      also(root.DynamicsCompressorNode, NativeDynamicsCompressorNode);
      also(root.ChannelSplitterNode, NativeChannelSplitterNode);
      also(root.ChannelMergerNode, NativeChannelMergerNode);
      also(root.AnalyserNode, NativeAnalyserNode);
      also(root.ConvolverNode, NativeConvolverNode);
      also(root.MediaStreamAudioDestinationNode, NativeMediaStreamDestination);
      also(root.MediaStreamAudioSourceNode, NativeMediaStreamSource);
      also(root.PeriodicWave, NativePeriodicWave);
      const W = function AudioWorkletNode(ctx, name, options) {
        if (!new.target) throw new TypeError("Failed to construct 'AudioWorkletNode': Please use the 'new' operator");
        if (ctx instanceof NativeAudioContext) return ctx._track(new NativeAudioWorkletNode(ctx, name, options || {}));
        if (!Real.AudioWorkletNode) unsupported('AudioWorkletNode');
        return new Real.AudioWorkletNode(ctx, name, options);
      };
      if (Real.AudioWorkletNode) W.prototype = Real.AudioWorkletNode.prototype;
      root.AudioWorkletNode = W;
      also(W, NativeAudioWorkletNode);
      also(Real.AudioWorkletNode, NativeAudioWorkletNode);
      // A worklet in the native engine cannot share memory with the page: the app takes its message-port path
      // (as in a browser without cross-origin isolation) instead of the SharedArrayBuffer one.
      try { Object.defineProperty(root, 'crossOriginIsolated', { get: () => false, configurable: true }); } catch {}
      trackWebAssembly();
      return true;
    },
  };
  root.__xenNativeAudioShim = shim;
  if (root.__xenNativeAudioTransport && root.__xenNativeAudioAutoInstall !== false) shim.install();
})(typeof window !== 'undefined' ? window : globalThis);
