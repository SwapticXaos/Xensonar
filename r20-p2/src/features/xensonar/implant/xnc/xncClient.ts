/**
 * NativeOwnerClient — browser side of the native sidecar/owner (see native/).
 *
 *   playerAction() --32 B--> WebSocket --> xnc-ws-bridge --UDP--> xnc_daemon
 *
 * Same call shape as XrgGovernor, so routePlayerAttack() works with either. Only COMMANDS
 * leave the browser; the audio bed never depends on this socket. Bounded by construction:
 * if the socket has unsent data queued, new gestures are refused (FULL) instead of piling up.
 *
 * In --no-foundation mode the browser foundation deliberately remains audible.
 * WS OPEN proves only that the bridge accepts connections, not that the daemon
 * accepted or rendered a note. requestDiagnostic() can probe daemon liveness.
 */
import { XRG, XRG_REJECT } from '../xrg/xrgAbi';
import type { XrgActionInput } from '../xrg/xrgGovernor';
import { decodeNativeSnapshot, NATIVE_SNAPSHOT_BYTES, type NativeSnapshot } from './nativeSnapshot';

export const XNC_OP_PANIC = 4;
export const XNC_OP_DIAG = 5;
export const XNC_OP_RFL_CONTROL = 6;
const META_RFL_GATE = 1 << 9;
const META_HAS_WALL_BIRTH = 1 << 8;
/** Must match XNC_TOKEN_SECONDARY in native/xnc.h: the daemon routes a RELEASE to the lane
 * that owns the voice. Player tokens stay below 2^30; secondary tokens carry bit 30. */
export const XNC_TOKEN_SECONDARY = 0x40000000;
export function nextNativeToken(previous: number, secondary: boolean): { seq: number; token: number } {
  const seq = (previous % 0x3ffffffe) + 1; // 1 .. 2^30-2, never 0
  return { seq, token: secondary ? (seq | XNC_TOKEN_SECONDARY) >>> 0 : seq };
}
const RECORD_BYTES = 32;
const MAX_ATTACK_BUFFERED_BYTES = RECORD_BYTES * 8;
const MAX_CONTROL_BUFFERED_BYTES = RECORD_BYTES * 12; // preserve a small local key-up/control headroom

/** DOM timestamps are normally relative to timeOrigin. Some integrations pass
 * Date.now()/Unix milliseconds; normalize those explicitly instead of silently
 * treating a huge negative age as a brand-new gesture. */
export function actionAgeMs(timestamp?: number, nowPerfMs = performance.now(), timeOriginMs = performance.timeOrigin): number | null {
  if (timestamp === undefined) return 0;
  if (!Number.isFinite(timestamp) || timestamp < 0) return null;
  const eventPerfMs = timestamp > 1_000_000_000_000 ? timestamp - timeOriginMs : timestamp;
  const age = nowPerfMs - eventPerfMs;
  if (!Number.isFinite(age) || age < -5) return null;
  return Math.max(0, age);
}

export type NativeState = 'connecting' | 'open' | 'closed';

export function defaultNativeOwnerWsUrl(): string {
  if (typeof window === 'undefined') return 'ws://127.0.0.1:47812';
  try {
    const q = new URLSearchParams(window.location.search);
    const explicit = q.get('xncHost');
    const host = explicit || (window.location.protocol.startsWith('http') ? window.location.hostname : '127.0.0.1');
    const port = q.get('xncWsPort') || '47812';
    return `ws://${host}:${port}`;
  } catch { return 'ws://127.0.0.1:47812'; }
}

export class NativeOwnerClient {
  static connect(url = defaultNativeOwnerWsUrl(), timeoutMs = 1500): Promise<NativeOwnerClient> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      ws.binaryType = 'arraybuffer';
      const client = new NativeOwnerClient(ws);
      let settled = false;
      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      };
      const timer = setTimeout(() => {
        fail(new Error('xnc-connect-timeout'));
        client.state = 'closed';
        ws.close();
      }, timeoutMs);
      ws.onopen = () => {
        if (settled) { ws.close(); return; }
        settled = true;
        clearTimeout(timer);
        client.state = 'open';
        resolve(client);
      };
      ws.onerror = () => { fail(new Error('xnc-connect-failed')); ws.close(); };
      ws.onclose = () => {
        clearTimeout(timer);
        fail(new Error('xnc-bridge-closed'));
        const wasOpen = client.state === 'open';
        client.state = 'closed';
        client.failPending(new Error('xnc-bridge-closed'));
        if (wasOpen) client.onClose?.();
      };
      ws.onmessage = (event: MessageEvent) => client.receiveDiagnostic(event.data);
    });
  }

  state: NativeState = 'connecting';
  onClose: (() => void) | null = null;
  readonly counters = { sent: 0, rejectedState: 0, rejectedStale: 0, rejectedFull: 0, rejectedBad: 0, releaseDropped: 0 };
  /** Last daemon snapshot obtained on the control plane. Used only to prove optional lane ownership. */
  lastDiagnostic: NativeSnapshot | null = null;
  private token = 0;
  private readonly activeHeldTokens = new Set<number>();
  private diagId = 0;
  private lastDiagAt = -Infinity;
  private pending: { id: number; resolve: (s: NativeSnapshot) => void; reject: (e: Error) => void; timer: number } | null = null;

  private constructor(private readonly ws: WebSocket) {}

  private failTransport(): void {
    if (this.state === 'closed') return;
    this.state = 'closed';
    this.failPending(new Error('xnc-bridge-closed'));
    try { this.ws.close(); } catch { /* already closing */ }
    queueMicrotask(() => this.onClose?.());
  }

  private encode(op: number, a: { preset: number; token: number; ageMs: number; freq: number; peak: number; pan: number; flags: number; birthWallMs?: number }): ArrayBuffer {
    const buf = new ArrayBuffer(RECORD_BYTES);
    const v = new DataView(buf);
    v.setUint32(0, ((op & 0xff) | (a.birthWallMs !== undefined ? META_HAS_WALL_BIRTH : 0) | ((a.preset & 0xffff) << 16)) >>> 0, true);
    v.setUint32(4, a.token >>> 0, true);
    // The original R3-B daemon ignores this word and stamps its own epoch.
    // The patched daemon uses it when meta bit 8 is set, so bridge stalls age out.
    v.setUint32(8, a.birthWallMs === undefined ? 0 : Math.floor(a.birthWallMs) >>> 0, true);
    v.setUint32(12, Math.min(0xffff, Math.max(0, Math.round(a.ageMs))), true);
    v.setFloat32(16, a.freq, true);
    v.setFloat32(20, a.peak, true);
    v.setFloat32(24, a.pan, true);
    v.setUint32(28, a.flags >>> 0, true);
    return buf;
  }

  private push(op: number, a: XrgActionInput): number {
    if (this.state !== 'open' || this.ws.readyState !== WebSocket.OPEN) {
      this.failTransport();
      this.counters.rejectedState++;
      return XRG_REJECT.STATE;
    }
    if (!Number.isInteger(a.preset) || a.preset < 0 || a.preset >= XRG.MAX_PRESETS ||
        !Number.isFinite(a.frequencyHz) || a.frequencyHz < 10 || a.frequencyHz > 20000 ||
        !Number.isFinite(a.peak) || a.peak <= 0 || a.peak > 2 ||
        (a.pan !== undefined && (!Number.isFinite(a.pan) || a.pan < -1 || a.pan > 1))) {
      this.counters.rejectedBad++; return XRG_REJECT.BAD;
    }
    const ageMs = actionAgeMs(a.eventTimeStamp);
    if (ageMs === null) { this.counters.rejectedBad++; return XRG_REJECT.BAD; }
    if (ageMs > XRG.MAX_ACTION_AGE_MS) { this.counters.rejectedStale++; return XRG_REJECT.STALE; } // late = dropped, never replayed
    if (this.ws.bufferedAmount + RECORD_BYTES > MAX_ATTACK_BUFFERED_BYTES) { this.counters.rejectedFull++; return XRG_REJECT.FULL; }
    const next = nextNativeToken(this.token, op === XRG.OP_SECONDARY);
    this.token = next.seq;
    const token = next.token;
    try {
      this.ws.send(this.encode(op, {
        preset: a.preset, token, ageMs, birthWallMs: Date.now() - ageMs,
        freq: a.frequencyHz, peak: a.peak, pan: a.pan ?? 0,
        flags: ((a.gesture ?? 1) & 0xff) | (((a.maxTones ?? 0) & 0xff) << 8) | (a.hold ? 1 << 16 : 0),
      }));
    } catch {
      // send() throwing means no record was enqueued. Only this case can use G.
      this.failTransport();
      this.counters.rejectedState++;
      return XRG_REJECT.STATE;
    }
    this.counters.sent++;
    if (a.hold) {
      if (this.activeHeldTokens.size >= 256) {
        const oldest = this.activeHeldTokens.values().next().value;
        if (oldest !== undefined) this.activeHeldTokens.delete(oldest);
      }
      this.activeHeldTokens.add(token);
    }
    return token;
  }

  playerAction(a: XrgActionInput): number { return this.push(XRG.OP_PLAYER, a); }
  secondaryAction(a: XrgActionInput): number { return this.push(XRG.OP_SECONDARY, a); }

  /** Compact latest-wins control for the resident native RFL renderer. No grain/window list crosses the socket. */
  rflControl(args: { generation: number; sourceFrame: number; playbackRate: number; gain: number; leadSec: number; gate: boolean; eventTimeStamp?: number }): boolean {
    if (this.state !== 'open' || this.ws.readyState !== WebSocket.OPEN) { this.failTransport(); return false; }
    const ageMs = actionAgeMs(args.eventTimeStamp);
    if (ageMs === null || ageMs > XRG.MAX_ACTION_AGE_MS) return false;
    if (!Number.isFinite(args.playbackRate) || args.playbackRate < 0.125 || args.playbackRate > 8 ||
        !Number.isFinite(args.gain) || args.gain < 0 || args.gain > 1.5 ||
        !Number.isFinite(args.leadSec) || args.leadSec < 0 || args.leadSec > 0.5 ||
        !Number.isInteger(args.sourceFrame) || args.sourceFrame < 0) return false;
    /* latest-wins state: one small record only. If local transport is backed up, this state is simply superseded later. */
    if (this.ws.bufferedAmount + RECORD_BYTES > MAX_ATTACK_BUFFERED_BYTES) return false;
    const buf = new ArrayBuffer(RECORD_BYTES);
    const v = new DataView(buf);
    const meta = (XNC_OP_RFL_CONTROL | META_HAS_WALL_BIRTH | (args.gate ? META_RFL_GATE : 0)) >>> 0;
    v.setUint32(0, meta, true);
    v.setUint32(4, args.generation >>> 0, true);
    v.setUint32(8, Math.floor(Date.now() - ageMs) >>> 0, true);
    v.setUint32(12, Math.min(0xffff, Math.max(0, Math.round(ageMs))), true);
    v.setFloat32(16, args.playbackRate, true);
    v.setFloat32(20, args.gain, true);
    v.setFloat32(24, args.leadSec, true);
    v.setUint32(28, args.sourceFrame >>> 0, true);
    try { this.ws.send(buf); return true; } catch { this.failTransport(); return false; }
  }

  release(token: number): void {
    if (this.state !== 'open' || token <= 0) return;
    if (this.ws.readyState !== WebSocket.OPEN) { this.failTransport(); return; }
    // Attacks are stopped earlier than control records, leaving bounded WS headroom for key-up.
    // If control headroom is exhausted we do NOT enqueue retries/catch-up; the token remains known
    // locally until panic/close, and the native HOLD_MAX remains the final bounded safety net.
    if (this.ws.bufferedAmount + RECORD_BYTES > MAX_CONTROL_BUFFERED_BYTES) { this.counters.releaseDropped++; return; }
    try {
      this.ws.send(this.encode(XRG.OP_RELEASE, { preset: 0, token, ageMs: 0, freq: 0, peak: 0, pan: 0, flags: 0 }));
      this.activeHeldTokens.delete(token);
    } catch { this.failTransport(); }
  }

  panic(): void {
    if (this.state !== 'open') return;
    if (this.ws.readyState !== WebSocket.OPEN) { this.failTransport(); return; }
    if (this.ws.bufferedAmount + RECORD_BYTES > MAX_CONTROL_BUFFERED_BYTES) { this.failTransport(); return; }
    try {
      this.ws.send(this.encode(XNC_OP_PANIC, { preset: 0, token: 0, ageMs: 0, freq: 0, peak: 0, pan: 0, flags: 0 }));
      this.activeHeldTokens.clear();
    } catch { this.failTransport(); }
  }

  /** Diagnostic/control thread only. The reply proves daemon reachability but NOT audible delivery. */
  requestDiagnostic(timeoutMs = 900): Promise<NativeSnapshot> {
    if (this.state !== 'open' || this.ws.readyState !== WebSocket.OPEN) {
      this.failTransport();
      return Promise.reject(new Error('xnc-bridge-closed'));
    }
    if (this.pending) return Promise.reject(new Error('xnc-diag-in-flight'));
    if (performance.now() - this.lastDiagAt < 300) return Promise.reject(new Error('xnc-diag-rate-limit'));
    if (this.ws.bufferedAmount + RECORD_BYTES > MAX_ATTACK_BUFFERED_BYTES) return Promise.reject(new Error('xnc-diag-socket-backpressure'));
    this.lastDiagAt = performance.now();
    const id = (this.diagId = (this.diagId + 1) >>> 0);
    const request = this.encode(XNC_OP_DIAG, { preset: 0, token: id, ageMs: 0, freq: 0, peak: 0, pan: 0, flags: 0 });
    return new Promise<NativeSnapshot>((resolve, reject) => {
      const timer = window.setTimeout(() => this.failPending(new Error('xnc-daemon-no-diag-reply')), timeoutMs);
      this.pending = { id, resolve, reject, timer };
      try { this.ws.send(request); }
      catch { this.failPending(new Error('xnc-diag-send-failed')); }
    });
  }

  private receiveDiagnostic(data: unknown): void {
    if (!(data instanceof ArrayBuffer) || data.byteLength !== NATIVE_SNAPSHOT_BYTES || !this.pending) return;
    try {
      const result = decodeNativeSnapshot(data);
      if (result.id !== this.pending.id) return;
      window.clearTimeout(this.pending.timer);
      const resolve = this.pending.resolve;
      this.pending = null;
      this.lastDiagnostic = result;
      resolve(result);
    } catch (e) { this.failPending(e instanceof Error ? e : new Error('xnc-diag-decode')); }
  }

  private failPending(error: Error): void {
    if (!this.pending) return;
    window.clearTimeout(this.pending.timer);
    const reject = this.pending.reject;
    this.pending = null;
    reject(error);
  }

  close(): void { this.activeHeldTokens.clear(); this.ws.close(); }
}

/**
 * Ownership chain for a player attack. Exactly one path makes the sound:
 *   native owner open  -> native (32-byte command; the browser builds no graph, renders nothing)
 *   otherwise          -> Implantat G (XrgGovernor) -> legacy 400.3 graph (routePlayerAttack)
 * A gesture rejected LOCALLY (STALE/FULL/BAD) is dropped on purpose: falling back to G here would play the
 * same key twice (late, and in two places). Only STATE (owner not open) falls through.
 * `owner.state` flips to 'closed' on SOCKET close, so a dead bridge hands the instrument back to G at
 * the next key press. Initial takeover is daemon-probed by useNativePlayerOwner; a daemon that dies later behind an unchanged bridge socket is still a bounded remaining liveness risk.
 */
export function routeWithOwner(
  owner: { state: string; playerAction(a: XrgActionInput): number } | null,
  fallback: (a: XrgActionInput) => number,
  action: XrgActionInput,
): { via: 'native' | 'fallback'; result: number } {
  if (owner && owner.state === 'open') {
    const r = owner.playerAction(action);
    if (r !== XRG_REJECT.STATE) return { via: 'native', result: r };
  }
  return { via: 'fallback', result: fallback(action) };
}
