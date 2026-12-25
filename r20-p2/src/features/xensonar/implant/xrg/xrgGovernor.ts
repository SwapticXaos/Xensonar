/**
 * XRG control shim (main thread) — the only API Xensonar talks to.
 *
 *   const gov = await XrgGovernor.create(ctx, { presets });
 *   await gov.engage(junction);                 // sample-accurate hand-off at the role ingress
 *   gov.playerAction({ preset, frequencyHz, peak, eventTimeStamp: e.timeStamp });
 *   gov.panic();  await gov.disengage();  gov.dispose();
 *
 * Everything here is cold/control plane. The running PCM path never waits for a
 * Promise, an ACK, React, a Worker or a socket: records go into a bounded SPSC ring
 * (SharedArrayBuffer) or — without cross-origin isolation — one small MessagePort
 * message per gesture. Telemetry is lossy and pull-based.
 */
import workletRaw from './xrg-governor.worklet.js?raw';
import {
  XRG,
  XRG_GESTURE,
  XRG_HANDOFF_LEAD_S,
  XRG_REJECT,
  XRG_ROLES,
  XRG_SNAPSHOT_MIN_INTERVAL_MS,
  XRG_XFADE_S,
  buildXrgWorkletSource,
  type XrgRole,
} from './xrgAbi';
import { XrgRingWriter, allocateXrgBuffers, canUseSharedMemory, encodeRecord, packFlags, type XrgBuffers, type XrgRecord } from './xrgRing';
import type { CompiledXrgPresets } from './xrgPresets';

export type XrgTransport = 'sab' | 'port';
export type XrgState = 'idle' | 'engaging' | 'engaged' | 'disengaging' | 'fault-passthrough' | 'bypassed' | 'disposed';

/** The four 400.3 role stems at their ingress: input -> splice -> analyser (see integration patch). */
export interface RoleIngressJunction {
  inputs: Record<XrgRole, AudioNode>;
  splices: Record<XrgRole, GainNode>;
  analyzers: Record<XrgRole, AudioNode>;
}

export interface XrgActionInput {
  preset: number;
  frequencyHz: number;
  peak: number;
  pan?: number;
  gesture?: number;
  hold?: boolean;
  maxTones?: number;
  /** event.timeStamp of the originating input event (same time origin as performance.now()). */
  eventTimeStamp?: number;
}

export interface XrgTelemetry {
  ready: boolean;
  quanta: number;
  quantumFrames: number;
  sounding: number;
  soundingPlayer: number;
  soundingSecondary: number;
  fading: number;
  soundingMax: number;
  fadingMax: number;
  admitted: number;
  rejPool: number;
  rejStale: number;
  rejShed: number;
  rejEpoch: number;
  rejBad: number;
  rejInactive: number;
  secAdmitted: number;
  secRejected: number;
  tonesAdmitted: number;
  tonesDetailDropped: number;
  stealSecondary: number;
  stealTail: number;
  stealPartial: number;
  spreadDeferrals: number;
  ageMaxMs: number;
  ageAvgMs: number;
  lastAgeMs: number;
  bedSanitized: number;
  playerSanitized: number;
  ctxGaps: number;
  wallGapMaxMs: number;
  wallStalls: number;
  ringHighWater: number;
  releases: number;
  panics: number;
  portRejects: number;
  bedPeak: number;
  playerPeak: number;
  headroom: number;
  engage: number;
  epoch: number;
  faulted: boolean;
}

export function decodeTelemetry(t: Int32Array): XrgTelemetry {
  const ageCount = t[XRG.T_AGE_COUNT];
  return {
    ready: t[XRG.C_READY] === 1,
    quanta: t[XRG.T_QUANTA],
    quantumFrames: t[XRG.T_QUANTUM_FRAMES],
    sounding: t[XRG.T_SOUNDING],
    soundingPlayer: t[XRG.T_SOUNDING_PLAYER],
    soundingSecondary: t[XRG.T_SOUNDING_SECONDARY],
    fading: t[XRG.T_FADING],
    soundingMax: t[XRG.T_SOUNDING_MAX],
    fadingMax: t[XRG.T_FADING_MAX],
    admitted: t[XRG.T_ADMITTED],
    rejPool: t[XRG.T_REJ_POOL],
    rejStale: t[XRG.T_REJ_STALE],
    rejShed: t[XRG.T_REJ_SHED],
    rejEpoch: t[XRG.T_REJ_EPOCH],
    rejBad: t[XRG.T_REJ_BAD],
    rejInactive: t[XRG.T_REJ_INACTIVE],
    secAdmitted: t[XRG.T_SEC_ADMITTED],
    secRejected: t[XRG.T_SEC_REJ],
    tonesAdmitted: t[XRG.T_TONES_ADMITTED],
    tonesDetailDropped: t[XRG.T_TONES_DETAIL_DROPPED],
    stealSecondary: t[XRG.T_STEAL_SECONDARY],
    stealTail: t[XRG.T_STEAL_TAIL],
    stealPartial: t[XRG.T_STEAL_PARTIAL],
    spreadDeferrals: t[XRG.T_SPREAD_DEFERRALS],
    ageMaxMs: t[XRG.T_AGE_MAX_MS],
    ageAvgMs: ageCount ? t[XRG.T_AGE_SUM_MS] / ageCount : 0,
    lastAgeMs: t[XRG.T_LAST_AGE_MS],
    bedSanitized: t[XRG.T_BED_SANITIZED],
    playerSanitized: t[XRG.T_PLAYER_SANITIZED],
    ctxGaps: t[XRG.T_CTX_GAPS],
    wallGapMaxMs: t[XRG.T_WALL_GAP_MAX_MS],
    wallStalls: t[XRG.T_WALL_STALLS],
    ringHighWater: t[XRG.T_RING_HIGH_WATER],
    releases: t[XRG.T_RELEASES],
    panics: t[XRG.T_PANICS],
    portRejects: t[XRG.T_PORT_REJECTS],
    bedPeak: t[XRG.T_BED_PEAK_Q] / 1e5,
    playerPeak: t[XRG.T_PLAYER_PEAK_Q] / 1e5,
    headroom: t[XRG.T_HEADROOM_Q] / 1e4,
    engage: t[XRG.T_ENGAGE_Q] / 1e4,
    epoch: t[XRG.T_EPOCH],
    faulted: t[XRG.T_FAULTED] === 1,
  };
}

// ------------------------------------------------------------------ module + node factory
const moduleCache = new WeakMap<BaseAudioContext, Promise<void>>();
const owners = new WeakMap<BaseAudioContext, XrgGovernor>();

/** Loads the processor once per context.
 * Xensonar's local Opera/single-file runtime can reject blob:file AudioWorklet
 * modules, so use the same self-contained data: fallback already proven by the
 * existing browser C11 implant. The processor source itself is unchanged.
 */
export function prepareXrgModule(ctx: BaseAudioContext): Promise<void> {
  let p = moduleCache.get(ctx);
  if (!p) {
    p = (async () => {
      if (!ctx.audioWorklet) throw new Error('audio-worklet-required');
      const source = buildXrgWorkletSource(workletRaw);
      const errors: string[] = [];
      const isLocalFile = typeof location !== 'undefined' && location.protocol === 'file:';
      if (isLocalFile) {
        try {
          await ctx.audioWorklet.addModule(`data:application/javascript;charset=utf-8,${encodeURIComponent(source)}`);
          return;
        } catch (error) {
          errors.push(`data:${error instanceof Error ? error.message : String(error)}`);
        }
      }
      if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
        try {
          await ctx.audioWorklet.addModule(url);
          return;
        } catch (error) {
          errors.push(`blob:${error instanceof Error ? error.message : String(error)}`);
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      if (!isLocalFile) {
        try {
          await ctx.audioWorklet.addModule(`data:application/javascript;charset=utf-8,${encodeURIComponent(source)}`);
          return;
        } catch (error) {
          errors.push(`data:${error instanceof Error ? error.message : String(error)}`);
        }
      }
      throw new Error(`xrg-worklet-load-failed (${errors.join(' | ') || 'no-supported-module-path'})`);
    })();
    moduleCache.set(ctx, p);
    p.catch(() => moduleCache.delete(ctx));
  }
  return p;
}

export function createXrgNode(
  ctx: BaseAudioContext,
  presets: CompiledXrgPresets,
  opts: { buffers: XrgBuffers | null; maxActionAgeMs: number; initialEpoch: number },
): AudioWorkletNode {
  return new AudioWorkletNode(ctx, XRG.PROCESSOR_NAME, {
    numberOfInputs: XRG.ROLES,
    numberOfOutputs: XRG.ROLES,
    outputChannelCount: [2, 2, 2, 2],
    channelCount: 2,
    channelCountMode: 'explicit',
    channelInterpretation: 'speakers',
    parameterData: { engage: 0 },
    processorOptions: {
      abi: XRG.ABI,
      sampleRate: ctx.sampleRate,
      controlBuffer: opts.buffers?.control,
      ringBuffer: opts.buffers?.ring,
      presetTable: presets.table,
      toneCounts: presets.toneCounts,
      presetCount: presets.count,
      maxActionAgeMs: opts.maxActionAgeMs,
      initialEpoch: opts.initialEpoch,
    },
  });
}

function setNow(param: AudioParam, value: number, ctx: BaseAudioContext): void {
  param.cancelScheduledValues(0);
  param.setValueAtTime(value, ctx.currentTime);
}

function waitForContextTime(ctx: BaseAudioContext, t: number, isCurrent: () => boolean): Promise<boolean> {
  return new Promise((resolve) => {
    const tick = () => {
      if (!isCurrent() || ctx.state === 'closed') return resolve(false);
      if (ctx.currentTime >= t) return resolve(true);
      setTimeout(tick, 15);
    };
    tick();
  });
}

export interface XrgCreateOptions {
  presets: CompiledXrgPresets;
  transport?: 'auto' | XrgTransport;
  maxActionAgeMs?: number;
  signal?: AbortSignal;
}

// ------------------------------------------------------------------ governor
export class XrgGovernor {
  static async create(ctx: BaseAudioContext, opts: XrgCreateOptions): Promise<XrgGovernor> {
    const existing = owners.get(ctx);
    if (existing && existing.state !== 'disposed') throw new Error('xrg-owner-exists');
    await prepareXrgModule(ctx);
    if (opts.signal?.aborted) throw new Error('xrg-create-aborted');
    const again = owners.get(ctx);
    if (again && again.state !== 'disposed') throw new Error('xrg-owner-exists');
    const gov = new XrgGovernor(ctx, opts);
    owners.set(ctx, gov);
    return gov;
  }

  static current(ctx: BaseAudioContext): XrgGovernor | null {
    const g = owners.get(ctx);
    return g && g.state !== 'disposed' ? g : null;
  }

  readonly ctx: BaseAudioContext;
  readonly node: AudioWorkletNode;
  readonly transport: XrgTransport;
  readonly presets: CompiledXrgPresets;
  readonly maxActionAgeMs: number;
  state: XrgState = 'idle';
  /** Lease counter: every ownership transition gets a new generation; stale continuations abort. */
  generation = 0;
  /** Voice fence: panic increments it; voices/records of older epochs are faded/refused. */
  epoch = 1;
  faultReason: string | null = null;
  quantumFrames = 0;
  lastIngressAgeMs = 0;
  externalLoad = 0;
  readonly ingress = { accepted: 0, rejectedState: 0, rejectedStale: 0, rejectedFull: 0, rejectedBad: 0 };
  readonly secondaryGate = { admitted: 0, refused: 0 };
  onStateChange: ((state: XrgState, detail: string | null) => void) | null = null;

  private readonly buffers: XrgBuffers | null;
  private readonly writer: XrgRingWriter | null;
  private readonly ctrlView: Int32Array | null;
  private readonly tel = new Int32Array(XRG.CTRL_WORDS);
  private junction: RoleIngressJunction | null = null;
  private chain: Promise<unknown> = Promise.resolve();
  private tokenSeq = 0;
  private readySeen = false;
  private readyWaiters: Array<() => void> = [];
  private lastSnapAt = 0;
  private snapSeq = 0;

  private constructor(ctx: BaseAudioContext, opts: XrgCreateOptions) {
    this.ctx = ctx;
    this.presets = opts.presets;
    this.maxActionAgeMs = opts.maxActionAgeMs ?? XRG.MAX_ACTION_AGE_MS;
    const sabOk = canUseSharedMemory();
    if (opts.transport === 'sab' && !sabOk) throw new Error('xrg-sab-requires-cross-origin-isolation');
    this.transport = opts.transport === 'port' || !sabOk ? 'port' : 'sab';
    this.buffers = this.transport === 'sab' ? allocateXrgBuffers(true) : null;
    this.ctrlView = this.buffers ? new Int32Array(this.buffers.control) : null;
    if (this.ctrlView) this.ctrlView[XRG.C_PANIC_EPOCH] = this.epoch;
    this.writer = this.buffers ? new XrgRingWriter(this.buffers) : null;
    this.node = createXrgNode(ctx, opts.presets, { buffers: this.buffers, maxActionAgeMs: this.maxActionAgeMs, initialEpoch: this.epoch });
    this.node.port.onmessage = (e: MessageEvent) => this.onMessage(e.data);
    this.node.onprocessorerror = () => this.emergencyBypass('processorerror');
  }

  // ---------------------------------------------------------------- hot ingress (main thread)
  playerAction(a: XrgActionInput): number {
    return this.push(XRG.OP_PLAYER, a);
  }

  secondaryAction(a: XrgActionInput): number {
    return this.push(XRG.OP_SECONDARY, a);
  }

  /** Key-up for held (sustain) tones. Percussive tones ignore it and keep their natural tail. */
  release(token: number): void {
    if (token <= 0 || this.state !== 'engaged') return;
    this.send({ op: XRG.OP_RELEASE, preset: 0, token, epoch: this.epoch, wallMs: Date.now(), freq: 0, peak: 0, pan: 0, flags: 0 });
  }

  private push(op: number, a: XrgActionInput): number {
    if (this.state !== 'engaged') {
      this.ingress.rejectedState++;
      return XRG_REJECT.STATE;
    }
    if (!(a.preset >= 0 && a.preset < this.presets.count) || !(a.frequencyHz > 0) || !(a.peak > 0)) {
      this.ingress.rejectedBad++;
      return XRG_REJECT.BAD;
    }
    const ageMs = a.eventTimeStamp !== undefined ? Math.max(0, performance.now() - a.eventTimeStamp) : 0;
    if (ageMs > this.maxActionAgeMs) {
      // The main thread was stalled: the gesture is already late — drop, never replay.
      this.ingress.rejectedStale++;
      return XRG_REJECT.STALE;
    }
    const token = (this.tokenSeq = (this.tokenSeq % 0x7ffffffe) + 1);
    const ok = this.send({
      op,
      preset: a.preset,
      token,
      epoch: this.epoch,
      wallMs: Date.now() - ageMs,
      freq: a.frequencyHz,
      peak: Math.min(2, a.peak),
      pan: Math.max(-1, Math.min(1, a.pan ?? 0)),
      flags: packFlags(a.gesture ?? XRG_GESTURE.DIRECT, a.maxTones ?? 0, !!a.hold),
    });
    if (!ok) {
      this.ingress.rejectedFull++;
      return XRG_REJECT.FULL;
    }
    this.ingress.accepted++;
    this.lastIngressAgeMs = ageMs;
    return token;
  }

  private send(rec: XrgRecord): boolean {
    if (this.writer) return this.writer.write(rec);
    const buf = new Int32Array(XRG.RECORD_WORDS);
    encodeRecord(buf, new Float32Array(buf.buffer), 0, rec);
    this.node.port.postMessage(buf, [buf.buffer]);
    return true;
  }

  /** Explicit, user-initiated only. Fades player + secondary voices of older epochs; bed untouched. */
  panic(): number {
    this.epoch = (this.epoch % 0x7ffffffe) + 1;
    if (this.writer) this.writer.setPanicEpoch(this.epoch);
    else this.node.port.postMessage({ type: 'PANIC', epoch: this.epoch });
    return this.epoch;
  }

  // ---------------------------------------------------------------- admission for legacy spawners
  /** 0..1. Voice occupancy combined with an external render-load signal (renderCapacity/underruns). */
  pressure(): number {
    const sounding = this.ctrlView ? Atomics.load(this.ctrlView, XRG.T_SOUNDING) : this.tel[XRG.T_SOUNDING];
    const occ = Math.min(1, Math.max(0, (sounding / XRG.CAP_SOUNDING - 0.5) / 0.4));
    return Math.max(occ, Math.min(1, Math.max(0, this.externalLoad)));
  }

  /** Ask *before* building an expensive class-C WebAudio graph. Cheap, non-blocking. */
  admitSecondary(priority = 0.5): boolean {
    const ok = priority > this.pressure();
    if (ok) this.secondaryGate.admitted++;
    else this.secondaryGate.refused++;
    return ok;
  }

  // ---------------------------------------------------------------- telemetry (lossy, class D)
  telemetry(): XrgTelemetry {
    if (this.ctrlView) {
      for (let i = 0; i < XRG.CTRL_WORDS; i++) this.tel[i] = Atomics.load(this.ctrlView, i);
    } else {
      const now = performance.now();
      if (now - this.lastSnapAt >= XRG_SNAPSHOT_MIN_INTERVAL_MS) {
        this.lastSnapAt = now;
        this.node.port.postMessage({ type: 'SNAP', id: ++this.snapSeq });
      }
    }
    return decodeTelemetry(this.tel);
  }

  resetStats(): void {
    this.node.port.postMessage({ type: 'RESET_STATS' });
    Object.assign(this.ingress, { accepted: 0, rejectedState: 0, rejectedStale: 0, rejectedFull: 0, rejectedBad: 0 });
    Object.assign(this.secondaryGate, { admitted: 0, refused: 0 });
    this.writer && (this.writer.highWater = 0);
  }

  // ---------------------------------------------------------------- ownership lifecycle
  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.chain.then(fn, fn);
    this.chain = next.catch(() => undefined);
    return next;
  }

  private setState(state: XrgState, detail: string | null): void {
    this.state = state;
    this.onStateChange?.(state, detail);
  }

  private engageParam(): AudioParam {
    const p = (this.node.parameters as unknown as Map<string, AudioParam>).get('engage');
    if (!p) throw new Error('xrg-engage-param-missing');
    return p;
  }

  private waitReady(timeoutMs: number, gen: number): Promise<boolean> {
    const sabReady = () => !!this.ctrlView && Atomics.load(this.ctrlView, XRG.C_READY) === 1;
    if (this.readySeen || sabReady()) return Promise.resolve(true);
    return new Promise((resolve) => {
      let settled = false;
      const done = (v: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        clearInterval(poll);
        resolve(v && gen === this.generation);
      };
      const timer = setTimeout(() => done(false), timeoutMs);
      const poll = setInterval(() => {
        if (sabReady()) done(true);
        else if (gen !== this.generation) done(false);
      }, 20);
      this.readyWaiters.push(() => done(true));
    });
  }

  /**
   * Sample-accurate hand-off: governor(engage 0→1) and splice(1→0) are complementary
   * AudioParam ramps keyed to the same context frame, so gov·x + splice·x ≡ x at every
   * sample regardless of when the main thread's connect()/disconnect() calls land.
   * A READY timeout is a failure, never an implicit success (fail-closed).
   */
  engage(j: RoleIngressJunction): Promise<void> {
    return this.serial(async () => {
      if (this.state !== 'idle') throw new Error(`xrg-engage-from-${this.state}`);
      const gen = ++this.generation;
      this.junction = j;
      this.setState('engaging', null);
      const engage = this.engageParam();
      setNow(engage, 0, this.ctx);
      XRG_ROLES.forEach((role, i) => {
        j.inputs[role].connect(this.node, 0, i);
        this.node.connect(j.analyzers[role], i, 0);
      });
      const alive = await this.waitReady(2500, gen);
      if (gen !== this.generation) return;
      if (!alive) {
        this.unwire(j);
        this.junction = null;
        this.setState('idle', 'ready-timeout');
        throw new Error('xrg-ready-timeout');
      }
      const t0 = this.ctx.currentTime + XRG_HANDOFF_LEAD_S;
      const t1 = t0 + XRG_XFADE_S;
      engage.cancelScheduledValues(0);
      engage.setValueAtTime(0, t0);
      engage.linearRampToValueAtTime(1, t1);
      for (const role of XRG_ROLES) {
        const g = j.splices[role].gain;
        g.cancelScheduledValues(0);
        g.setValueAtTime(1, t0);
        g.linearRampToValueAtTime(0, t1);
      }
      const reached = await waitForContextTime(this.ctx, t1 + 0.03, () => gen === this.generation);
      if (!reached || gen !== this.generation) return;
      for (const role of XRG_ROLES) {
        try {
          j.inputs[role].disconnect(j.splices[role]); // silent path removed -> exactly one path per role
        } catch {
          /* already disconnected */
        }
        setNow(j.splices[role].gain, 0, this.ctx);
      }
      setNow(engage, 1, this.ctx);
      this.setState('engaged', null);
    });
  }

  disengage(): Promise<void> {
    return this.serial(async () => {
      if (this.state !== 'engaged' && this.state !== 'fault-passthrough') return;
      const j = this.junction;
      if (!j) return;
      const gen = ++this.generation;
      this.setState('disengaging', this.faultReason);
      for (const role of XRG_ROLES) j.inputs[role].connect(j.splices[role]); // gain is 0 -> silent
      const engage = this.engageParam();
      const t0 = this.ctx.currentTime + XRG_HANDOFF_LEAD_S;
      const t1 = t0 + XRG_XFADE_S;
      engage.cancelScheduledValues(0);
      engage.setValueAtTime(1, t0);
      engage.linearRampToValueAtTime(0, t1);
      for (const role of XRG_ROLES) {
        const g = j.splices[role].gain;
        g.cancelScheduledValues(0);
        g.setValueAtTime(0, t0);
        g.linearRampToValueAtTime(1, t1);
      }
      const reached = await waitForContextTime(this.ctx, t1 + 0.03, () => gen === this.generation);
      if (!reached || gen !== this.generation) return;
      this.unwire(j);
      for (const role of XRG_ROLES) setNow(j.splices[role].gain, 1, this.ctx);
      setNow(engage, 0, this.ctx);
      this.junction = null;
      this.setState(this.faultReason ? 'bypassed' : 'idle', this.faultReason);
    });
  }

  private unwire(j: RoleIngressJunction): void {
    XRG_ROLES.forEach((role) => {
      try {
        j.inputs[role].disconnect(this.node);
      } catch {
        /* not connected */
      }
      try {
        this.node.disconnect(j.analyzers[role]);
      } catch {
        /* not connected */
      }
    });
  }

  /** processorerror = processor is dead (outputs silence). Restore the 400.3 path immediately. */
  private emergencyBypass(reason: string): void {
    this.faultReason = reason;
    this.generation++;
    const j = this.junction;
    if (j) {
      for (const role of XRG_ROLES) {
        j.inputs[role].connect(j.splices[role]);
        setNow(j.splices[role].gain, 1, this.ctx);
      }
      this.unwire(j);
      this.junction = null;
    }
    if (this.state !== 'disposed') this.setState('bypassed', reason);
  }

  private onMessage(d: unknown): void {
    if (!d || typeof d !== 'object') return;
    const m = d as { type?: string; frames?: number; tel?: Int32Array; reason?: string };
    if (m.type === 'READY') {
      this.readySeen = true;
      this.quantumFrames = m.frames ?? 0;
      this.readyWaiters.splice(0).forEach((f) => f());
    } else if (m.type === 'SNAP' && m.tel instanceof Int32Array) {
      this.tel.set(m.tel.subarray(0, XRG.CTRL_WORDS));
    } else if (m.type === 'FAULT') {
      // In-processor fault: the kernel already passes the bed through; close the player
      // lane and cross-fade back to the direct 400.3 path.
      this.faultReason = String(m.reason ?? 'fault');
      if (this.state === 'engaged' || this.state === 'engaging') {
        this.setState('fault-passthrough', this.faultReason);
        void this.disengage().catch(() => undefined);
      }
    }
  }

  dispose(): void {
    if (this.state === 'disposed') return;
    if (this.junction) this.emergencyBypass('dispose');
    this.generation++;
    this.node.port.onmessage = null;
    this.node.onprocessorerror = null;
    try {
      this.node.disconnect();
    } catch {
      /* ignore */
    }
    this.setState('disposed', null);
    if (owners.get(this.ctx) === this) owners.delete(this.ctx);
  }

  async shutdown(): Promise<void> {
    try {
      await this.disengage();
    } catch {
      /* fall through to dispose */
    }
    this.dispose();
  }
}

/**
 * Call-site adapter for Xensonar's attack handler. Contract:
 *  - governor engaged      -> resident voice, "now"
 *  - governor not engaged  -> legacy path (400.3 behaviour, e.g. during start-up)
 *  - STALE / FULL          -> dropped on purpose. Falling back to legacy here would
 *                             re-introduce exactly the late replay we are removing.
 */
export function routePlayerAttack(gov: XrgGovernor | null, action: XrgActionInput, legacy: () => void): number {
  if (!gov) {
    legacy();
    return XRG_REJECT.STATE;
  }
  const r = gov.playerAction(action);
  if (r === XRG_REJECT.STATE) legacy();
  return r;
}
