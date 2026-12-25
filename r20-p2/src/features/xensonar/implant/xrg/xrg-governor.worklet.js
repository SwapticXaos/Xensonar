/*
 * XRG — Xensonar Realtime Governor · AudioWorkletProcessor
 * ---------------------------------------------------------------------------
 * Socket B' : four-role ingress junction (main / drone / rhythm / space)
 *             + resident fixed-size player voice core (class B)
 *             + secondary lane (class C, first to be refused / stolen).
 *
 * Contract inside process():
 *   - no allocation, no closures, no strings/JSON, no logging
 *   - no postMessage — sole exceptions: one READY after the first quantum and
 *     one FAULT if the processor had to fall back to bed-only pass-through
 *   - every loop is bounded (ring drain, spawn, steal scan, voice render)
 *   - the block length is read from the output buffer; 128 is never assumed
 *   - bed stems are copied sample-exact (engage == 1): never delayed, never
 *     ducked, never gated by player load, never touched by panic
 *
 * `XRG` (ABI constants) is prepended by buildXrgWorkletSource() in xrgAbi.ts.
 */

const ABI = XRG.ABI | 0;
const ROLES = XRG.ROLES | 0;
const CAP = XRG.RING_CAPACITY | 0;
const MASK = CAP - 1;
const RW = XRG.RECORD_WORDS | 0;
const CTRL_WORDS = XRG.CTRL_WORDS | 0;

const R_META = XRG.R_META | 0, R_TOKEN = XRG.R_TOKEN | 0, R_EPOCH = XRG.R_EPOCH | 0, R_WALL = XRG.R_WALL | 0;
const R_FREQ = XRG.R_FREQ | 0, R_PEAK = XRG.R_PEAK | 0, R_PAN = XRG.R_PAN | 0, R_FLAGS = XRG.R_FLAGS | 0;
const OP_PLAYER = XRG.OP_PLAYER | 0, OP_SECONDARY = XRG.OP_SECONDARY | 0, OP_RELEASE = XRG.OP_RELEASE | 0;

const C_WRITE = XRG.C_WRITE | 0, C_READ = XRG.C_READ | 0, C_PANIC_EPOCH = XRG.C_PANIC_EPOCH | 0;
const C_ABI = XRG.C_ABI | 0, C_READY = XRG.C_READY | 0;
const T_QUANTA = XRG.T_QUANTA | 0, T_QUANTUM_FRAMES = XRG.T_QUANTUM_FRAMES | 0;
const T_SOUNDING = XRG.T_SOUNDING | 0, T_SOUNDING_PLAYER = XRG.T_SOUNDING_PLAYER | 0;
const T_SOUNDING_SECONDARY = XRG.T_SOUNDING_SECONDARY | 0, T_FADING = XRG.T_FADING | 0;
const T_FIRST_COUNTER = XRG.T_FIRST_COUNTER | 0, T_LAST_COUNTER = XRG.T_LAST_COUNTER | 0;
const T_ADMITTED = XRG.T_ADMITTED | 0, T_REJ_POOL = XRG.T_REJ_POOL | 0, T_REJ_STALE = XRG.T_REJ_STALE | 0;
const T_REJ_EPOCH = XRG.T_REJ_EPOCH | 0, T_REJ_BAD = XRG.T_REJ_BAD | 0, T_REJ_INACTIVE = XRG.T_REJ_INACTIVE | 0;
const T_SEC_ADMITTED = XRG.T_SEC_ADMITTED | 0, T_SEC_REJ = XRG.T_SEC_REJ | 0;
const T_TONES_ADMITTED = XRG.T_TONES_ADMITTED | 0, T_TONES_DETAIL_DROPPED = XRG.T_TONES_DETAIL_DROPPED | 0;
const T_STEAL_SECONDARY = XRG.T_STEAL_SECONDARY | 0, T_STEAL_TAIL = XRG.T_STEAL_TAIL | 0;
const T_STEAL_PARTIAL = XRG.T_STEAL_PARTIAL | 0, T_SPREAD_DEFERRALS = XRG.T_SPREAD_DEFERRALS | 0;
const T_AGE_MAX_MS = XRG.T_AGE_MAX_MS | 0, T_AGE_SUM_MS = XRG.T_AGE_SUM_MS | 0, T_AGE_COUNT = XRG.T_AGE_COUNT | 0;
const T_BED_SANITIZED = XRG.T_BED_SANITIZED | 0, T_PLAYER_SANITIZED = XRG.T_PLAYER_SANITIZED | 0;
const T_CTX_GAPS = XRG.T_CTX_GAPS | 0, T_WALL_GAP_MAX_MS = XRG.T_WALL_GAP_MAX_MS | 0, T_WALL_STALLS = XRG.T_WALL_STALLS | 0;
const T_RING_HIGH_WATER = XRG.T_RING_HIGH_WATER | 0, T_RELEASES = XRG.T_RELEASES | 0, T_PANICS = XRG.T_PANICS | 0;
const T_VOICES_FREED = XRG.T_VOICES_FREED | 0, T_PORT_REJECTS = XRG.T_PORT_REJECTS | 0;
const T_SOUNDING_MAX = XRG.T_SOUNDING_MAX | 0, T_FADING_MAX = XRG.T_FADING_MAX | 0;
const T_BED_PEAK_Q = XRG.T_BED_PEAK_Q | 0, T_PLAYER_PEAK_Q = XRG.T_PLAYER_PEAK_Q | 0, T_HEADROOM_Q = XRG.T_HEADROOM_Q | 0;
const T_REJ_SHED = XRG.T_REJ_SHED | 0;
const T_ENGAGE_Q = XRG.T_ENGAGE_Q | 0, T_EPOCH = XRG.T_EPOCH | 0, T_FAULTED = XRG.T_FAULTED | 0, T_LAST_AGE_MS = XRG.T_LAST_AGE_MS | 0;

const POOL = XRG.POOL_SIZE | 0;
const CAP_SOUNDING = XRG.CAP_SOUNDING | 0;
const MAX_ACTIONS = XRG.MAX_ACTIONS_PER_QUANTUM | 0;
const MAX_TONES_Q = XRG.MAX_TONES_PER_QUANTUM | 0;
const MAX_DRAIN = XRG.MAX_DRAIN_PER_QUANTUM | 0;
const SECONDARY_ADMIT = XRG.SECONDARY_ADMIT_SOUNDING | 0;
const SHED_AGE_MS = +XRG.SHED_AGE_MS;
const TAIL_ENV = +XRG.TAIL_STEAL_ENV;
const HOLD_MAX_S = +XRG.HOLD_MAX_S;
const SUSTAIN_TAU_S = +XRG.SUSTAIN_TAU_S;
const HR_W0 = +XRG.HEADROOM_W0, HR_ATK = +XRG.HEADROOM_ATTACK_S, HR_REL = +XRG.HEADROOM_RELEASE_S;
const BED_LIM = +XRG.BED_SANITY_LIMIT, PLAYER_LIM = +XRG.PLAYER_SANITY_LIMIT;
const WALL_STALL_MS = XRG.WALL_STALL_MS | 0;
const SCRATCH = XRG.SCRATCH_FRAMES | 0;

const MAX_TONES = XRG.MAX_TONES | 0, TONE_STRIDE = XRG.TONE_STRIDE | 0;
const P_FREQ_MUL = XRG.P_FREQ_MUL | 0, P_GAIN_MUL = XRG.P_GAIN_MUL | 0, P_CUTOFF = XRG.P_CUTOFF | 0, P_Q = XRG.P_Q | 0;
const P_DELAY = XRG.P_DELAY | 0, P_DUR = XRG.P_DUR | 0, P_WAVE = XRG.P_WAVE | 0, P_ATTACK = XRG.P_ATTACK | 0;
const P_SUSTAIN = XRG.P_SUSTAIN | 0, P_RELEASE = XRG.P_RELEASE | 0, P_PAN_SPREAD = XRG.P_PAN_SPREAD | 0;

const S_FREE = 0, S_WAIT = 1, S_RUN = 2, S_REL = 3, S_FADE = 4;
const ADMITTED = 1, REJECTED = 0, DEFER = -1;
const ENV_FLOOR = 1e-4; // -80 dB: a percussive voice below this is finished
const DENORM = 1e-15;

// Resident sine table (module evaluation = cold path, once per AudioWorkletGlobalScope).
const SINE_SIZE = 4096;
const SINE = new Float32Array(SINE_SIZE + 1);
for (let i = 0; i <= SINE_SIZE; i++) SINE[i] = Math.sin((2 * Math.PI * i) / SINE_SIZE);

class XrgGovernorProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{ name: 'engage', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'a-rate' }];
  }

  constructor(options) {
    super(options);
    const o = (options && options.processorOptions) || {};
    this.sr = o.sampleRate > 0 ? +o.sampleRate : typeof sampleRate === 'number' ? sampleRate : 48000;
    // Harness-only injection point; structured clone never carries functions in production.
    this.clock = typeof o.clock === 'function' ? o.clock : Date.now;
    this.q = 0;
    this.faulted = 0;
    this.faultReason = '';
    this.faultSent = false;
    this.readySent = false;
    this.testFaultAtQuantum = typeof o.testFaultAtQuantum === 'number' ? o.testFaultAtQuantum | 0 : -1;

    // ---- transport: SharedArrayBuffer ring (preferred) or local ring fed by the port
    this.shared = !!(o.controlBuffer && o.ringBuffer);
    this.ctrl = this.shared ? new Int32Array(o.controlBuffer) : new Int32Array(CTRL_WORDS);
    const ring = this.shared ? o.ringBuffer : new ArrayBuffer(CAP * RW * 4);
    this.ringI32 = new Int32Array(ring);
    this.ringF32 = new Float32Array(ring);
    if (!this.shared) this.ctrl[C_PANIC_EPOCH] = o.initialEpoch | 0 || 1;
    this.epoch = this.ld(C_PANIC_EPOCH) | 0;
    this.ctrl[C_ABI] = ABI;
    this.ctrl[T_EPOCH] = this.epoch;
    this.maxAgeMs = o.maxActionAgeMs > 0 ? +o.maxActionAgeMs : +XRG.MAX_ACTION_AGE_MS;

    // ---- resident preset table (already flattened + importance-sorted on the main thread)
    this.table = o.presetTable instanceof Float32Array ? o.presetTable : new Float32Array(TONE_STRIDE * MAX_TONES);
    this.toneCounts = o.toneCounts instanceof Int32Array ? o.toneCounts : new Int32Array(1);
    this.presetCount = Math.max(
      0,
      Math.min(o.presetCount | 0, this.toneCounts.length, (this.table.length / (TONE_STRIDE * MAX_TONES)) | 0),
    );
    if ((o.abi | 0) !== ABI) {
      this.faulted = 1;
      this.faultReason = 'abi-mismatch';
      this.ctrl[T_FAULTED] = 1;
    }

    this.stealFadeFrames = Math.max(8, Math.round((XRG.STEAL_FADE_MS * this.sr) / 1000));
    this.panicFadeFrames = Math.max(8, Math.round((XRG.PANIC_FADE_MS * this.sr) / 1000));

    // ---- voice pool, struct-of-arrays, allocated exactly once
    const P = POOL;
    this.vState = new Int8Array(P);
    this.vCls = new Int8Array(P);
    this.vRank = new Int8Array(P);
    this.vWave = new Int8Array(P);
    this.vAtk = new Int8Array(P);
    this.vToken = new Int32Array(P);
    this.vEpoch = new Int32Array(P);
    this.vDelay = new Int32Array(P);
    this.vAge = new Int32Array(P);
    this.vDur = new Int32Array(P);
    this.vRelFr = new Int32Array(P);
    this.vPhase = new Float64Array(P);
    this.vInc = new Float64Array(P);
    this.vEnv = new Float64Array(P);
    this.vAtkInc = new Float64Array(P);
    this.vDecMul = new Float64Array(P);
    this.vSus = new Float64Array(P);
    this.vRelDec = new Float64Array(P);
    this.vGain = new Float64Array(P);
    this.vPanL = new Float64Array(P);
    this.vPanR = new Float64Array(P);
    this.vA1 = new Float64Array(P);
    this.vA2 = new Float64Array(P);
    this.vA3 = new Float64Array(P);
    this.vIc1 = new Float64Array(P);
    this.vIc2 = new Float64Array(P);
    this.freeStack = new Int32Array(P);
    this.freeTop = 0;
    for (let v = P - 1; v >= 0; v--) this.freeStack[this.freeTop++] = v;
    this.sounding = 0;
    this.soundingPlayer = 0;
    this.soundingSecondary = 0;
    this.fading = 0;
    this.toneBudget = 0;

    this.vFilt = new Int8Array(P);
    this.osc = new Float32Array(SCRATCH);
    this.mixL = new Float32Array(SCRATCH);
    this.mixR = new Float32Array(SCRATCH);
    this.secL = new Float32Array(SCRATCH);
    this.secR = new Float32Array(SCRATCH);
    this.hg = 1;
    this.coefN = 0;
    this.atkC = 0;
    this.relC = 0;
    this.lastWall = 0;
    this.expectFrame = -1;
    this.bedPeak = 0;
    this.playerPeak = 0;

    // Cold control plane. Runs on the render thread *between* quanta, never inside process().
    this.port.onmessage = (e) => this.onPortMessage(e.data);
  }

  ld(i) {
    return this.shared ? Atomics.load(this.ctrl, i) : this.ctrl[i];
  }

  // ------------------------------------------------------------------ control plane
  onPortMessage(d) {
    if (d instanceof Int32Array) {
      // MessagePort fallback transport: copy records into the local bounded ring.
      const count = (d.length / RW) | 0;
      const ctrl = this.ctrl;
      for (let k = 0; k < count; k++) {
        const w = ctrl[C_WRITE] | 0;
        const r = ctrl[C_READ] | 0;
        if (((w - r) | 0) >= CAP) {
          ctrl[T_PORT_REJECTS]++;
          continue;
        }
        const off = (w & MASK) * RW;
        for (let j = 0; j < RW; j++) this.ringI32[off + j] = d[k * RW + j];
        ctrl[C_WRITE] = (w + 1) | 0;
      }
      return;
    }
    if (!d || typeof d !== 'object') return;
    if (d.type === 'PANIC') {
      if (!this.shared) this.ctrl[C_PANIC_EPOCH] = d.epoch | 0;
    } else if (d.type === 'SNAP') {
      this.port.postMessage({ type: 'SNAP', id: d.id | 0, tel: this.ctrl.slice(0, CTRL_WORDS) });
    } else if (d.type === 'RESET_STATS') {
      for (let i = T_FIRST_COUNTER; i <= T_LAST_COUNTER; i++) this.ctrl[i] = 0;
    }
  }

  // ------------------------------------------------------------------ render entry
  process(inputs, outputs, parameters) {
    if (this.faulted) {
      this.passthrough(inputs, outputs, parameters);
      this.reportFaultOnce();
      return true;
    }
    try {
      if (this.testFaultAtQuantum >= 0 && this.q === this.testFaultAtQuantum) throw new Error('xrg-test-fault');
      this.run(inputs, outputs, parameters);
    } catch (err) {
      // Fail-safe for the bed, fail-closed for the player lane.
      this.faulted = 1;
      this.ctrl[T_FAULTED] = 1;
      this.faultReason = err && err.message ? String(err.message) : 'unknown';
      this.passthrough(inputs, outputs, parameters);
      this.reportFaultOnce();
    }
    return true;
  }

  reportFaultOnce() {
    if (this.faultSent) return;
    this.faultSent = true;
    this.port.postMessage({ type: 'FAULT', reason: this.faultReason || 'fault' });
  }

  run(inputs, outputs, parameters) {
    const out0 = outputs[0];
    if (!out0 || out0.length === 0) return;
    const n = out0[0].length | 0;
    const ctrl = this.ctrl;
    this.q = (this.q + 1) | 0;
    ctrl[T_QUANTA] = this.q;
    ctrl[T_QUANTUM_FRAMES] = n;
    if (!this.readySent) {
      this.readySent = true;
      ctrl[C_READY] = 1;
      this.port.postMessage({ type: 'READY', frames: n, abi: ABI, shared: this.shared });
    }

    // Render-thread stall probe: wall-clock gap between consecutive callbacks.
    const now = this.clock();
    if (this.lastWall !== 0) {
      const gap = (now - this.lastWall) | 0;
      if (gap > ctrl[T_WALL_GAP_MAX_MS]) ctrl[T_WALL_GAP_MAX_MS] = gap;
      if (gap >= WALL_STALL_MS) ctrl[T_WALL_STALLS]++;
    }
    this.lastWall = now;
    if (typeof currentFrame === 'number') {
      if (this.expectFrame >= 0 && currentFrame !== this.expectFrame) ctrl[T_CTX_GAPS]++;
      this.expectFrame = currentFrame + n;
    }

    this.checkPanic();
    const eng = parameters.engage;
    const engConst = eng.length === 1;
    const e0 = eng[0];
    ctrl[T_ENGAGE_Q] = (e0 * 10000) | 0;
    this.drain(!(engConst && e0 <= 0), now);
    this.passthrough(inputs, outputs, parameters);
    if (this.sounding + this.fading > 0) this.renderVoices(outputs, n, eng, engConst, e0);
    else {
      this.hg = 1;
      this.playerPeak *= 0.995;
    }

    ctrl[T_SOUNDING] = this.sounding;
    ctrl[T_SOUNDING_PLAYER] = this.soundingPlayer;
    ctrl[T_SOUNDING_SECONDARY] = this.soundingSecondary;
    ctrl[T_FADING] = this.fading;
    if (this.sounding > ctrl[T_SOUNDING_MAX]) ctrl[T_SOUNDING_MAX] = this.sounding;
    if (this.fading > ctrl[T_FADING_MAX]) ctrl[T_FADING_MAX] = this.fading;
    ctrl[T_BED_PEAK_Q] = (this.bedPeak * 100000) | 0;
    ctrl[T_PLAYER_PEAK_Q] = (this.playerPeak * 100000) | 0;
    ctrl[T_HEADROOM_Q] = (this.hg * 10000) | 0;
  }

  // ------------------------------------------------------------------ ingress
  checkPanic() {
    const pe = this.ld(C_PANIC_EPOCH) | 0;
    if (pe === this.epoch) return;
    this.epoch = pe;
    for (let v = 0; v < POOL; v++) {
      const st = this.vState[v];
      if (st >= S_WAIT && st <= S_REL && this.vEpoch[v] !== pe) this.beginFade(v, this.panicFadeFrames);
    }
    this.ctrl[T_PANICS]++;
    this.ctrl[T_EPOCH] = pe;
  }

  drain(active, now) {
    const ctrl = this.ctrl;
    const I = this.ringI32;
    let r = this.ld(C_READ) | 0;
    const w = this.ld(C_WRITE) | 0;
    const depth = (w - r) | 0;
    if (depth <= 0) return;
    if (depth > ctrl[T_RING_HIGH_WATER]) ctrl[T_RING_HIGH_WATER] = depth;
    const now31 = now & 0x7fffffff;
    let examined = 0;
    let actions = 0;
    let deferred = false;
    this.toneBudget = MAX_TONES_Q;
    while (r !== w && examined < MAX_DRAIN) {
      const off = (r & MASK) * RW;
      examined++;
      const op = I[off + R_META] & 0xff;
      const recEpoch = I[off + R_EPOCH] | 0;
      if (recEpoch !== this.epoch) this.checkPanic(); // panic word may have landed after our first look
      if (recEpoch !== this.epoch) {
        ctrl[T_REJ_EPOCH]++;
        r = (r + 1) | 0;
        continue;
      }
      if (op === OP_RELEASE) {
        this.releaseToken(I[off + R_TOKEN] | 0);
        r = (r + 1) | 0;
        continue;
      }
      if (op !== OP_PLAYER && op !== OP_SECONDARY) {
        ctrl[T_REJ_BAD]++;
        r = (r + 1) | 0;
        continue;
      }
      let age = (now31 - (I[off + R_WALL] & 0x7fffffff)) | 0;
      if (age < 0) age = age > -2000 ? 0 : age & 0x7fffffff;
      if (age > this.maxAgeMs) {
        // "Now or never": a late gesture is dropped, never replayed.
        ctrl[op === OP_PLAYER ? T_REJ_STALE : T_SEC_REJ]++;
        r = (r + 1) | 0;
        continue;
      }
      if (!active) {
        ctrl[T_REJ_INACTIVE]++;
        r = (r + 1) | 0;
        continue;
      }
      // Newest-first under overload: if more is pending than this quantum can admit,
      // an already-late record yields to fresher ones instead of being served in FIFO order.
      if (age > SHED_AGE_MS && ((w - r) | 0) > MAX_ACTIONS - actions) {
        ctrl[op === OP_PLAYER ? T_REJ_SHED : T_SEC_REJ]++;
        r = (r + 1) | 0;
        continue;
      }
      if (actions >= MAX_ACTIONS) {
        deferred = true; // micro-spread: next quantum, still bounded by the age check
        break;
      }
      const res = this.spawn(op, off, actions);
      if (res === DEFER) {
        deferred = true;
        break;
      }
      if (res === ADMITTED && op === OP_PLAYER) {
        if (age > ctrl[T_AGE_MAX_MS]) ctrl[T_AGE_MAX_MS] = age;
        ctrl[T_AGE_SUM_MS] += age;
        ctrl[T_AGE_COUNT]++;
        ctrl[T_LAST_AGE_MS] = age;
      }
      actions++;
      r = (r + 1) | 0;
    }
    if (this.shared) Atomics.store(ctrl, C_READ, r);
    else ctrl[C_READ] = r;
    if (deferred) ctrl[T_SPREAD_DEFERRALS]++;
  }

  spawn(op, off, actionsSoFar) {
    const ctrl = this.ctrl;
    const I = this.ringI32;
    const F = this.ringF32;
    const cls = op === OP_PLAYER ? 1 : 2;
    const preset = (I[off + R_META] >>> 16) & 0xffff;
    const freq = F[off + R_FREQ];
    const peak = F[off + R_PEAK];
    let pan = F[off + R_PAN];
    const flags = I[off + R_FLAGS] | 0;
    if (preset >= this.presetCount || !(freq >= 10 && freq <= 20000) || !(peak > 0 && peak <= 2)) {
      ctrl[T_REJ_BAD]++;
      return REJECTED;
    }
    if (!(pan >= -1 && pan <= 1)) pan = 0;
    let want = this.toneCounts[preset] | 0;
    const maxTones = (flags >>> 8) & 0xff;
    if (maxTones > 0 && maxTones < want) want = maxTones;
    if (want <= 0) {
      ctrl[T_REJ_BAD]++;
      return REJECTED;
    }
    if (cls === 2 && this.sounding >= SECONDARY_ADMIT) {
      ctrl[T_SEC_REJ]++;
      return REJECTED;
    }
    if (this.toneBudget < want && actionsSoFar > 0) return DEFER;
    const hold = (flags >>> 16) & 1;
    const token = I[off + R_TOKEN] | 0;
    let admitted = 0;
    // Tones are importance-ordered: under pressure the least important partials go first.
    for (let j = 0; j < want && this.toneBudget > 0; j++) {
      const slot = this.allocSlot(cls, j);
      if (slot < 0) break;
      this.initVoice(slot, cls, preset, j, token, freq, peak, pan, hold);
      admitted++;
      this.toneBudget--;
    }
    if (admitted === 0) {
      ctrl[cls === 1 ? T_REJ_POOL : T_SEC_REJ]++;
      return REJECTED;
    }
    ctrl[T_TONES_ADMITTED] += admitted;
    if (admitted < want) ctrl[T_TONES_DETAIL_DROPPED] += want - admitted;
    ctrl[cls === 1 ? T_ADMITTED : T_SEC_ADMITTED]++;
    return ADMITTED;
  }

  /**
   * Explicit steal rule (same or lower priority only):
   *   secondary (any)  >  quiet/releasing player tail (env < -12 dB)  >
   *   older player partial (rank > 0) — only for a new fundamental.
   * Fundamentals of sounding player actions are never stolen by new actions.
   */
  allocSlot(cls, rank) {
    if (this.sounding < CAP_SOUNDING) return this.freeTop > 0 ? this.freeStack[--this.freeTop] : -1;
    let best = -1;
    let bestScore = -1;
    const sr = this.sr;
    for (let v = 0; v < POOL; v++) {
      const st = this.vState[v];
      if (st === S_FREE || st === S_FADE) continue;
      const env = this.vEnv[v];
      let score;
      if (this.vCls[v] === 2) score = 3000 + (1 - env) * 100;
      else {
        if (cls === 2) continue;
        if (st === S_REL || st === S_WAIT || env < TAIL_ENV) score = 2000 + (1 - env) * 100;
        else if (rank === 0 && this.vRank[v] > 0) {
          const ageS = this.vAge[v] / sr;
          score = 1000 + this.vRank[v] * 10 + (ageS < 4 ? ageS : 4) * 5;
        } else continue;
      }
      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    }
    if (best < 0 || this.freeTop === 0) return -1;
    if (bestScore >= 3000) this.ctrl[T_STEAL_SECONDARY]++;
    else if (bestScore >= 2000) this.ctrl[T_STEAL_TAIL]++;
    else this.ctrl[T_STEAL_PARTIAL]++;
    this.beginFade(best, this.stealFadeFrames);
    return this.freeStack[--this.freeTop];
  }

  initVoice(v, cls, preset, rank, token, freq, peak, pan, hold) {
    const T = this.table;
    const b = (preset * MAX_TONES + rank) * TONE_STRIDE;
    const sr = this.sr;
    const nyq = sr * 0.45;
    let f = freq * T[b + P_FREQ_MUL];
    if (f > nyq) f = nyq;
    if (f < 5) f = 5;
    let cutoff = T[b + P_CUTOFF];
    if (!(cutoff > 20)) cutoff = 20;
    if (cutoff > nyq) cutoff = nyq;
    const q = T[b + P_Q] > 0.3 ? T[b + P_Q] : 0.3;
    const sus = T[b + P_SUSTAIN] > 0 ? T[b + P_SUSTAIN] : 0;
    const atkFr = Math.max(1, Math.round(T[b + P_ATTACK] * sr));
    const relFr = Math.max(16, Math.round(T[b + P_RELEASE] * sr));
    let durFr = Math.max(atkFr + relFr + 1, Math.round(T[b + P_DUR] * sr));
    if (hold && sus > 0) durFr = Math.max(durFr, Math.round(HOLD_MAX_S * sr));
    const delayFr = Math.max(0, Math.round(T[b + P_DELAY] * sr));
    const decMul =
      sus > 0 ? Math.exp(-1 / (sr * SUSTAIN_TAU_S)) : Math.exp(Math.log(0.001) / Math.max(1, durFr - atkFr));
    // TPT state-variable low-pass, coefficients fixed per voice (computed once, here).
    const g = Math.tan((Math.PI * cutoff) / sr);
    const k = 1 / q;
    const a1 = 1 / (1 + g * (g + k));
    const wave = T[b + P_WAVE] | 0;
    // Filter bypass where the low-pass is provably inaudible: pure sine far below a
    // non-resonant cutoff (|H| > -0.07 dB), or cutoff at the top of the band.
    const filtered = !((wave === 0 && q <= 1 && f < cutoff * 0.35) || cutoff >= nyq * 0.98);
    let p = pan;
    if (rank > 0) p += (rank & 1 ? 1 : -1) * T[b + P_PAN_SPREAD];
    if (p < -1) p = -1;
    else if (p > 1) p = 1;
    const ang = (p + 1) * 0.25 * Math.PI;

    this.vState[v] = delayFr > 0 ? S_WAIT : S_RUN;
    this.vCls[v] = cls;
    this.vRank[v] = rank;
    this.vWave[v] = wave;
    this.vFilt[v] = filtered ? 1 : 0;
    this.vAtk[v] = 1;
    this.vToken[v] = token;
    this.vEpoch[v] = this.epoch;
    this.vDelay[v] = delayFr;
    this.vAge[v] = 0;
    this.vDur[v] = durFr;
    this.vRelFr[v] = relFr;
    this.vPhase[v] = 0;
    this.vInc[v] = f / sr;
    this.vEnv[v] = 0;
    this.vAtkInc[v] = 1 / atkFr;
    this.vDecMul[v] = decMul;
    this.vSus[v] = sus;
    this.vRelDec[v] = 0;
    this.vGain[v] = peak * T[b + P_GAIN_MUL];
    this.vPanL[v] = Math.cos(ang);
    this.vPanR[v] = Math.sin(ang);
    this.vA1[v] = a1;
    this.vA2[v] = g * a1;
    this.vA3[v] = g * g * a1;
    this.vIc1[v] = 0;
    this.vIc2[v] = 0;
    this.sounding++;
    if (cls === 1) this.soundingPlayer++;
    else this.soundingSecondary++;
  }

  beginFade(v, frames) {
    const st = this.vState[v];
    if (st === S_FREE || st === S_FADE) return;
    this.sounding--;
    if (this.vCls[v] === 1) this.soundingPlayer--;
    else this.soundingSecondary--;
    if (st === S_WAIT || this.vEnv[v] <= 0) {
      this.vState[v] = S_FREE;
      this.freeStack[this.freeTop++] = v;
      this.ctrl[T_VOICES_FREED]++;
      return;
    }
    this.vState[v] = S_FADE;
    this.vRelDec[v] = this.vEnv[v] / frames;
    this.fading++;
  }

  endVoice(v, st) {
    if (st === S_FADE) this.fading--;
    else {
      this.sounding--;
      if (this.vCls[v] === 1) this.soundingPlayer--;
      else this.soundingSecondary--;
    }
    this.vState[v] = S_FREE;
    this.freeStack[this.freeTop++] = v;
    this.ctrl[T_VOICES_FREED]++;
  }

  releaseToken(token) {
    let hit = 0;
    for (let v = 0; v < POOL; v++) {
      if (this.vToken[v] !== token || this.vSus[v] <= 0) continue;
      const st = this.vState[v];
      if (st === S_WAIT) {
        this.endVoice(v, S_WAIT);
        hit++;
      } else if (st === S_RUN) {
        this.vState[v] = S_REL;
        this.vRelDec[v] = this.vEnv[v] / this.vRelFr[v];
        hit++;
      }
    }
    if (hit) this.ctrl[T_RELEASES]++;
  }

  // ------------------------------------------------------------------ bed junction
  passthrough(inputs, outputs, parameters) {
    const eng = parameters.engage;
    const engConst = eng.length === 1;
    const e0 = eng[0];
    let peak = this.bedPeak * 0.995;
    let bad = 0;
    for (let r = 0; r < ROLES; r++) {
      const out = outputs[r];
      if (!out || out.length === 0) continue;
      const inp = inputs[r];
      const silent = !inp || inp.length === 0 || (engConst && e0 <= 0);
      for (let c = 0; c < out.length && c < 2; c++) {
        const o = out[c];
        const n = o.length;
        if (silent) {
          o.fill(0);
          continue;
        }
        const x = c < inp.length ? inp[c] : inp[0];
        if (engConst && e0 >= 1) {
          for (let i = 0; i < n; i++) {
            const s = x[i];
            if (s === s && s <= BED_LIM && s >= -BED_LIM) {
              o[i] = s;
              const a = s < 0 ? -s : s;
              if (a > peak) peak = a;
            } else {
              o[i] = 0;
              bad++;
            }
          }
        } else {
          for (let i = 0; i < n; i++) {
            const s = x[i];
            if (s === s && s <= BED_LIM && s >= -BED_LIM) {
              const y = s * (engConst ? e0 : eng[i]);
              o[i] = y;
              const a = y < 0 ? -y : y;
              if (a > peak) peak = a;
            } else {
              o[i] = 0;
              bad++;
            }
          }
        }
      }
    }
    this.bedPeak = peak;
    if (bad) this.ctrl[T_BED_SANITIZED] += bad;
  }

  // ------------------------------------------------------------------ voice core
  renderVoices(outputs, n, eng, engConst, e0) {
    const out0 = outputs[0];
    const out3 = outputs[3] && outputs[3].length ? outputs[3] : out0;
    const pL = out0[0];
    const pR = out0.length > 1 ? out0[1] : null;
    const sL = out3[0];
    const sR = out3.length > 1 ? out3[1] : null;
    const mixL = this.mixL, mixR = this.mixR, secL = this.secL, secR = this.secR;
    let peak = this.playerPeak * 0.995;
    let bad = 0;
    let off = 0;
    while (off < n) {
      const cn = n - off < SCRATCH ? n - off : SCRATCH;
      mixL.fill(0, 0, cn);
      mixR.fill(0, 0, cn);
      secL.fill(0, 0, cn);
      secR.fill(0, 0, cn);
      let w = 0;
      for (let v = 0; v < POOL; v++) if (this.vState[v] >= S_RUN) w += this.vGain[v] * this.vEnv[v];
      for (let v = 0; v < POOL; v++) if (this.vState[v] !== S_FREE) this.renderVoice(v, cn);

      // Density-aware headroom: many simultaneous voices get quieter-denser instead of
      // slamming the master limiter (which would duck the protected bed).
      if (cn !== this.coefN) {
        this.coefN = cn;
        this.atkC = 1 - Math.exp(-cn / (this.sr * HR_ATK));
        this.relC = 1 - Math.exp(-cn / (this.sr * HR_REL));
      }
      const target = w > HR_W0 ? Math.sqrt(HR_W0 / w) : 1;
      const g0 = this.hg;
      const g1 = g0 + (target - g0) * (target < g0 ? this.atkC : this.relC);
      this.hg = g1;
      const dg = (g1 - g0) / cn;
      let g = g0;
      for (let i = 0; i < cn; i++) {
        g += dg;
        const ge = g * (engConst ? e0 : eng[off + i]);
        let l = mixL[i] * ge;
        let rr = mixR[i] * ge;
        const zl = secL[i] * ge;
        const zr = secR[i] * ge;
        if (!(l === l && l <= PLAYER_LIM && l >= -PLAYER_LIM)) { l = 0; bad++; }
        if (!(rr === rr && rr <= PLAYER_LIM && rr >= -PLAYER_LIM)) { rr = 0; bad++; }
        pL[off + i] += l;
        if (pR) pR[off + i] += rr;
        if (zl === zl && zr === zr) {
          sL[off + i] += zl;
          if (sR) sR[off + i] += zr;
        }
        const a = l < 0 ? -l : l;
        if (a > peak) peak = a;
      }
      off += cn;
    }
    this.playerPeak = peak;
    if (bad) this.ctrl[T_PLAYER_SANITIZED] += bad;
  }

  renderVoice(v, cn) {
    let st = this.vState[v];
    let i0 = 0;
    if (st === S_WAIT) {
      const d = this.vDelay[v];
      if (d >= cn) {
        this.vDelay[v] = d - cn;
        return;
      }
      i0 = d;
      this.vDelay[v] = 0;
      st = S_RUN;
    }
    // ---- pass 1: oscillator, one branch-free loop per waveform (PolyBLEP for edges)
    const osc = this.osc;
    const inc = this.vInc[v];
    let phase = this.vPhase[v];
    const wave = this.vWave[v];
    if (wave === 0) {
      for (let i = i0; i < cn; i++) {
        const x = phase * SINE_SIZE;
        const k = x | 0;
        osc[i] = SINE[k] + (SINE[k + 1] - SINE[k]) * (x - k);
        phase += inc;
        if (phase >= 1) phase -= 1;
      }
    } else if (wave === 2) {
      for (let i = i0; i < cn; i++) {
        let s = 2 * phase - 1;
        if (phase < inc) {
          const t = phase / inc;
          s -= t + t - t * t - 1;
        } else if (phase > 1 - inc) {
          const t = (phase - 1) / inc;
          s -= t * t + t + t + 1;
        }
        osc[i] = s;
        phase += inc;
        if (phase >= 1) phase -= 1;
      }
    } else if (wave === 3) {
      for (let i = i0; i < cn; i++) {
        let s = phase < 0.5 ? 1 : -1;
        if (phase < inc) {
          const t = phase / inc;
          s += t + t - t * t - 1;
        } else if (phase > 1 - inc) {
          const t = (phase - 1) / inc;
          s += t * t + t + t + 1;
        }
        let p2 = phase + 0.5;
        if (p2 >= 1) p2 -= 1;
        if (p2 < inc) {
          const t = p2 / inc;
          s -= t + t - t * t - 1;
        } else if (p2 > 1 - inc) {
          const t = (p2 - 1) / inc;
          s -= t * t + t + t + 1;
        }
        osc[i] = s;
        phase += inc;
        if (phase >= 1) phase -= 1;
      }
    } else {
      for (let i = i0; i < cn; i++) {
        osc[i] = phase < 0.5 ? 4 * phase - 1 : 3 - 4 * phase;
        phase += inc;
        if (phase >= 1) phase -= 1;
      }
    }
    // ---- pass 2: envelope (+ TPT-SVF low-pass unless bypassed) + constant-power pan mix
    const L = this.vCls[v] === 1 ? this.mixL : this.secL;
    const R = this.vCls[v] === 1 ? this.mixR : this.secR;
    let env = this.vEnv[v];
    let atk = this.vAtk[v];
    const atkInc = this.vAtkInc[v];
    const decMul = this.vDecMul[v];
    const sus = this.vSus[v];
    let relDec = this.vRelDec[v];
    let age = this.vAge[v];
    const relFr = this.vRelFr[v];
    const relStart = this.vDur[v] - relFr;
    const gl = this.vPanL[v] * this.vGain[v];
    const gr = this.vPanR[v] * this.vGain[v];
    let ended = false;
    let i = i0;
    if (this.vFilt[v] === 1) {
      const a1 = this.vA1[v], a2 = this.vA2[v], a3 = this.vA3[v];
      let ic1 = this.vIc1[v], ic2 = this.vIc2[v];
      for (; i < cn; i++) {
        if (st === S_RUN) {
          if (atk === 1) {
            env += atkInc;
            if (env >= 1) { env = 1; atk = 0; }
          } else {
            env = sus + (env - sus) * decMul;
            if (sus === 0 && env < ENV_FLOOR) { ended = true; break; }
          }
          if (age >= relStart) { st = S_REL; relDec = env / relFr; }
        } else {
          env -= relDec;
          if (env <= 0) { env = 0; ended = true; break; }
        }
        age++;
        const v3 = osc[i] - ic2;
        const v1 = a1 * ic1 + a2 * v3;
        const v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2 * v1 - ic1;
        ic2 = 2 * v2 - ic2;
        const y = v2 * env;
        L[i] += y * gl;
        R[i] += y * gr;
      }
      if (ic1 < DENORM && ic1 > -DENORM) ic1 = 0;
      if (ic2 < DENORM && ic2 > -DENORM) ic2 = 0;
      this.vIc1[v] = ic1;
      this.vIc2[v] = ic2;
    } else {
      for (; i < cn; i++) {
        if (st === S_RUN) {
          if (atk === 1) {
            env += atkInc;
            if (env >= 1) { env = 1; atk = 0; }
          } else {
            env = sus + (env - sus) * decMul;
            if (sus === 0 && env < ENV_FLOOR) { ended = true; break; }
          }
          if (age >= relStart) { st = S_REL; relDec = env / relFr; }
        } else {
          env -= relDec;
          if (env <= 0) { env = 0; ended = true; break; }
        }
        age++;
        const y = osc[i] * env;
        L[i] += y * gl;
        R[i] += y * gr;
      }
    }
    if (ended) {
      this.endVoice(v, st);
      return;
    }
    this.vState[v] = st;
    this.vPhase[v] = phase;
    this.vEnv[v] = env;
    this.vAtk[v] = atk;
    this.vRelDec[v] = relDec;
    this.vAge[v] = age;
  }
}

registerProcessor(XRG.PROCESSOR_NAME, XrgGovernorProcessor);
