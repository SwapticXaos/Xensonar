/**
 * XRG command ring — single producer (main thread) / single consumer (render thread).
 *
 * - Fixed capacity (XRG.RING_CAPACITY records of XRG.RECORD_WORDS Int32 words).
 * - Full ring = explicit ingress reject. The producer never overwrites unread records,
 *   the consumer never "catches up": stale records are dropped by age on the consumer side.
 * - Publication order: plain record stores, then Atomics.store(WRITE). The consumer's
 *   Atomics.load(WRITE) therefore observes a fully written record (JS memory model, SAB).
 * - Works on plain ArrayBuffers too (same-thread harness, MessagePort fallback encoding).
 */
import { XRG } from './xrgAbi';

export interface XrgBuffers {
  shared: boolean;
  control: ArrayBuffer | SharedArrayBuffer;
  ring: ArrayBuffer | SharedArrayBuffer;
}

export function canUseSharedMemory(): boolean {
  return typeof SharedArrayBuffer !== 'undefined' && (globalThis as { crossOriginIsolated?: boolean }).crossOriginIsolated === true;
}

export function allocateXrgBuffers(shared: boolean): XrgBuffers {
  const controlBytes = XRG.CTRL_WORDS * 4;
  const ringBytes = XRG.RING_CAPACITY * XRG.RECORD_WORDS * 4;
  if (shared) {
    return { shared: true, control: new SharedArrayBuffer(controlBytes), ring: new SharedArrayBuffer(ringBytes) };
  }
  return { shared: false, control: new ArrayBuffer(controlBytes), ring: new ArrayBuffer(ringBytes) };
}

export function packMeta(op: number, preset: number): number {
  return ((op & 0xff) | ((preset & 0xffff) << 16)) | 0;
}

export function packFlags(gesture: number, maxTones: number, hold: boolean): number {
  return ((gesture & 0xff) | ((maxTones & 0xff) << 8) | (hold ? 1 << 16 : 0)) | 0;
}

export function wall31(wallMs: number): number {
  return Math.floor(wallMs) & 0x7fffffff;
}

export interface XrgRecord {
  op: number;
  preset: number;
  token: number;
  epoch: number;
  wallMs: number;
  freq: number;
  peak: number;
  pan: number;
  flags: number;
}

/** Encode one record into caller-owned views (MessagePort fallback path). */
export function encodeRecord(outI32: Int32Array, outF32: Float32Array, base: number, r: XrgRecord): void {
  outI32[base + XRG.R_META] = packMeta(r.op, r.preset);
  outI32[base + XRG.R_TOKEN] = r.token | 0;
  outI32[base + XRG.R_EPOCH] = r.epoch | 0;
  outI32[base + XRG.R_WALL] = wall31(r.wallMs);
  outF32[base + XRG.R_FREQ] = r.freq;
  outF32[base + XRG.R_PEAK] = r.peak;
  outF32[base + XRG.R_PAN] = r.pan;
  outI32[base + XRG.R_FLAGS] = r.flags | 0;
}

export class XrgRingWriter {
  readonly ctrl: Int32Array;
  readonly i32: Int32Array;
  readonly f32: Float32Array;
  readonly shared: boolean;
  highWater = 0;

  constructor(buffers: XrgBuffers) {
    this.shared = buffers.shared;
    this.ctrl = new Int32Array(buffers.control);
    this.i32 = new Int32Array(buffers.ring);
    this.f32 = new Float32Array(buffers.ring);
  }

  private load(i: number): number {
    return this.shared ? Atomics.load(this.ctrl, i) : this.ctrl[i];
  }

  depth(): number {
    return (this.load(XRG.C_WRITE) - this.load(XRG.C_READ)) | 0;
  }

  /** O(1), allocation-free. Returns false when the ring is full (explicit reject). */
  write(r: XrgRecord): boolean {
    const w = this.load(XRG.C_WRITE) | 0;
    const rd = this.load(XRG.C_READ) | 0;
    const depth = (w - rd) | 0;
    if (depth >= XRG.RING_CAPACITY) return false;
    encodeRecord(this.i32, this.f32, (w & (XRG.RING_CAPACITY - 1)) * XRG.RECORD_WORDS, r);
    if (this.shared) Atomics.store(this.ctrl, XRG.C_WRITE, (w + 1) | 0);
    else this.ctrl[XRG.C_WRITE] = (w + 1) | 0;
    if (depth + 1 > this.highWater) this.highWater = depth + 1;
    return true;
  }

  setPanicEpoch(epoch: number): void {
    if (this.shared) Atomics.store(this.ctrl, XRG.C_PANIC_EPOCH, epoch | 0);
    else this.ctrl[XRG.C_PANIC_EPOCH] = epoch | 0;
  }
}
