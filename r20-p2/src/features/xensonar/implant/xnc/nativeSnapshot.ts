/** Passive XNC control-plane snapshot (UDP op=5, ABI v2 / 192-byte reply, never a PCM/RT ACK). */
export const NATIVE_SNAPSHOT_BYTES = 192;
export const NATIVE_SNAPSHOT_ABI = 2;
const DIAG_MAGIC = 0x31444e58;

export interface NativeSnapshot {
  id: number;
  nativeMonoMs: number;
  sidecar: boolean;
  pipewire: boolean;
  /** Native resident RFL lane is configured in the one physical owner. */
  rflOwned: boolean;
  pwClockComparable: boolean;
  foundationAsset: boolean;
  foundationTone: boolean;
  /** Product AudioHost has an active device callback / managed output route. */
  deviceConnected: boolean;
  /** Any native Foundation implementation (asset, synthetic musical bed, or explicit test tone) is active. */
  foundationReady: boolean;
  callbackCount: number;
  framesMixed: number;
  callbackWallMaxMs: number;
  pwSkippedCycles: number;
  pwLateIntervals: number;
  pwOverBudget: number;
  pwTimelineResets: number;
  pwInvalidPositions: number;
  pwNoBuffer: number;
  playerFramesMissing: number;
  playerBlocksPublished: number;
  playerLaneSkips: number;
  secondaryFramesMissing: number;
  playerCommandsEnqueued: number;
  playerCommandsRejected: number;
  ctlAccepted: number;
  ctlRejectedFull: number;
  pubBusy: number;
  staleRejected: number;
  epoch: number;
  quantumFrames: number;
  daemonBootId: string;
}

export function decodeNativeSnapshot(buffer: ArrayBuffer): NativeSnapshot {
  if (buffer.byteLength !== NATIVE_SNAPSHOT_BYTES) throw new Error('xnc-diag-length');
  const v = new DataView(buffer);
  if (v.getUint32(0, true) !== DIAG_MAGIC || v.getUint32(8, true) !== NATIVE_SNAPSHOT_ABI) throw new Error('xnc-diag-version');
  const u64 = (offset: number) => {
    const n = v.getBigUint64(offset, true);
    if (n > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('xnc-diag-counter-overflow');
    return Number(n);
  };
  const nativeNs = v.getBigUint64(16, true);
  const flags = v.getUint32(12, true);
  return {
    id: v.getUint32(4, true),
    nativeMonoMs: Number(nativeNs / 1_000_000n) + Number(nativeNs % 1_000_000n) / 1_000_000,
    sidecar: (flags & 1) !== 0,
    pipewire: (flags & 2) !== 0,
    rflOwned: (flags & 4) !== 0,
    pwClockComparable: (flags & 8) !== 0,
    foundationAsset: (flags & 16) !== 0,
    foundationTone: (flags & 32) !== 0,
    deviceConnected: (flags & 64) !== 0,
    foundationReady: (flags & 128) !== 0,
    callbackCount: u64(24),
    framesMixed: u64(32),
    callbackWallMaxMs: u64(40) / 1_000_000,
    pwSkippedCycles: u64(48),
    pwLateIntervals: u64(56),
    pwOverBudget: u64(64),
    playerFramesMissing: u64(72),
    playerBlocksPublished: u64(80),
    playerLaneSkips: u64(88),
    playerCommandsEnqueued: u64(96),
    playerCommandsRejected: u64(104),
    secondaryFramesMissing: u64(112),
    ctlRejectedFull: u64(120),
    epoch: v.getUint32(128, true),
    quantumFrames: v.getUint32(132, true),
    daemonBootId: v.getBigUint64(136, true).toString(),
    pwTimelineResets: u64(144),
    pwInvalidPositions: u64(152),
    pwNoBuffer: u64(160),
    ctlAccepted: u64(168),
    pubBusy: u64(176),
    staleRejected: u64(184),
  };
}
