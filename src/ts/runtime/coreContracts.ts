/* A02 / A03 / A04: Five canonical runtime contracts with strict field boundaries:
   1. Pitch     — finite positive Hz + optional tuning provenance (refHz, ratio, cents, scaleId, step, rootHz, periodRatio)
                  with explicit authority; MPE quantization happens only at the output boundary.
   2. Time      — contextId, epoch, integer frame, sampleRate, anchored interpolation & invalidation on suspend/seek/rate-change.
   3. Material  — id, revision, sampleRate, frames, channelCount, half-open dirty span [start, end), revision identity
                  guarding mutable Float32Array backing views, and deterministic offline operator recipes.
   4. Voice     — providerId, lane, keyId, voiceId, pitch, startFrame, capabilities, and idempotent stop/panic ledger.
   5. NativeRPC — complete 11-route /__xen_* inventory + canonical XSPC v1 binary header encoder & validator.
   Plus Focus/Gesture arbitration (A03) enforcing text/dialog > active-pointer > active-editor > visible-room.
   Built by tools/ts_module.cjs into __XenTs_coreContracts. Zone: KALT/WARM (zero audio-thread allocations). */

export type PitchAuthority = 'hz' | 'ratio' | 'cents' | 'step';

export interface PitchSpec {
  readonly hz: number;
  readonly authority: PitchAuthority;
  readonly refHz: number;
  readonly rootHz: number;
  readonly ratio: number | null;
  readonly cents: number | null;
  readonly scaleId: string | null;
  readonly step: number | null;
  readonly stepsPerPeriod: number;
  readonly periodRatio: number;
}

export interface PitchInput {
  readonly hz?: number;
  readonly authority?: PitchAuthority;
  readonly refHz?: number;
  readonly rootHz?: number;
  readonly ratio?: number | readonly [number, number] | null;
  readonly cents?: number | null;
  readonly scaleId?: string | null;
  readonly step?: number | null;
  readonly stepsPerPeriod?: number;
  readonly periodRatio?: number;
}

export interface MpePitchOutput {
  readonly note: number;
  readonly bend14: number;
  readonly bendSigned: number;
  readonly semitoneOffset: number;
  readonly range: number;
  readonly centsError: number;
  readonly sourceHz: number;
  readonly refHz: number;
}

export function createPitchSpec(input: number | PitchInput): PitchSpec {
  if (typeof input === 'number') {
    const hz = Number.isFinite(input) && input > 0 ? input : 440;
    return Object.freeze({
      hz,
      authority: 'hz',
      refHz: 440,
      rootHz: hz,
      ratio: 1,
      cents: 0,
      scaleId: null,
      step: null,
      stepsPerPeriod: 12,
      periodRatio: 2,
    });
  }
  const refHz = typeof input.refHz === 'number' && Number.isFinite(input.refHz) && input.refHz > 0 ? input.refHz : 440;
  const rootHz = typeof input.rootHz === 'number' && Number.isFinite(input.rootHz) && input.rootHz > 0 ? input.rootHz : refHz;
  const periodRatio = typeof input.periodRatio === 'number' && Number.isFinite(input.periodRatio) && input.periodRatio > 1 ? input.periodRatio : 2;
  let ratio: number | null = null;
  if (Array.isArray(input.ratio) && input.ratio.length === 2) {
    const num = Number(input.ratio[0]);
    const den = Number(input.ratio[1]);
    if (Number.isFinite(num) && Number.isFinite(den) && num > 0 && den > 0) ratio = num / den;
  } else if (typeof input.ratio === 'number' && Number.isFinite(input.ratio) && input.ratio > 0) {
    ratio = input.ratio;
  }
  const cents = typeof input.cents === 'number' && Number.isFinite(input.cents) ? input.cents : null;
  const step = typeof input.step === 'number' && Number.isFinite(input.step) ? input.step : null;
  const stepsPerPeriod = typeof input.stepsPerPeriod === 'number' && Number.isFinite(input.stepsPerPeriod) && input.stepsPerPeriod > 0
    ? input.stepsPerPeriod
    : 12;
  const scaleId = typeof input.scaleId === 'string' && input.scaleId.trim() ? input.scaleId.trim() : null;

  let authority: PitchAuthority = input.authority ?? (
    typeof input.hz === 'number' && Number.isFinite(input.hz) && input.hz > 0 ? 'hz'
      : ratio !== null ? 'ratio'
        : cents !== null ? 'cents'
          : step !== null ? 'step' : 'hz'
  );

  let hz = typeof input.hz === 'number' && Number.isFinite(input.hz) && input.hz > 0 ? input.hz : 0;
  if (authority === 'ratio' && ratio !== null) {
    hz = rootHz * ratio;
  } else if (authority === 'cents' && cents !== null) {
    hz = rootHz * Math.pow(2, cents / 1200);
  } else if (authority === 'step' && step !== null) {
    hz = rootHz * Math.pow(periodRatio, step / stepsPerPeriod);
  } else if (!(hz > 0)) {
    if (ratio !== null) { hz = rootHz * ratio; authority = 'ratio'; }
    else if (cents !== null) { hz = rootHz * Math.pow(2, cents / 1200); authority = 'cents'; }
    else if (step !== null) { hz = rootHz * Math.pow(periodRatio, step / stepsPerPeriod); authority = 'step'; }
    else { hz = refHz; authority = 'hz'; }
  }

  const resolvedRatio = ratio ?? (hz / rootHz);
  const resolvedCents = cents ?? (1200 * Math.log2(hz / rootHz));
  return Object.freeze({
    hz,
    authority,
    refHz,
    rootHz,
    ratio: resolvedRatio,
    cents: resolvedCents,
    scaleId,
    step,
    stepsPerPeriod,
    periodRatio,
  });
}

export function pitchToHz(pitch: number | PitchSpec | PitchInput): number {
  if (typeof pitch === 'number') return Number.isFinite(pitch) && pitch > 0 ? pitch : 440;
  if (pitch && typeof pitch === 'object' && typeof pitch.hz === 'number' && Number.isFinite(pitch.hz) && pitch.hz > 0 && typeof pitch.authority === 'string') {
    return pitch.hz;
  }
  return createPitchSpec(pitch).hz;
}

export function pitchToMpe(pitch: number | PitchSpec | PitchInput, bendRangeSemitones = 48): MpePitchOutput {
  const spec = (pitch && typeof pitch === 'object' && typeof pitch.hz === 'number' && Number.isFinite(pitch.hz) && pitch.hz > 0 && typeof pitch.authority === 'string')
    ? (pitch as PitchSpec)
    : createPitchSpec(pitch);
  const range = Math.max(1, Math.min(96, Number.isFinite(bendRangeSemitones) ? bendRangeSemitones : 48));
  // Standard MIDI A4 is 440 Hz; always quantize from true acoustic Hz at the output edge.
  const midiFloat = 69 + 12 * Math.log2(spec.hz / 440);
  const note = Math.max(0, Math.min(127, Math.round(midiFloat)));
  const semitoneOffset = midiFloat - note;
  const normalized = Math.max(-1, Math.min(1, semitoneOffset / range));
  const bend14 = Math.max(0, Math.min(16383, Math.round(8192 + normalized * 8191)));
  const bendSigned = bend14 - 8192;
  const actualSemitones = note + (bendSigned / 8191) * range;
  const centsError = (actualSemitones - midiFloat) * 100;
  return Object.freeze({
    note,
    bend14,
    bendSigned,
    semitoneOffset,
    range,
    centsError,
    sourceHz: spec.hz,
    refHz: spec.refHz,
  });
}

// ============================================================================
// Contract 2: Time (contextId, epoch, integer frame, sampleRate, anchor rules)
// ============================================================================

export type AudioTimeState = 'running' | 'suspended' | 'closed';

export interface TimeAnchor {
  readonly contextId: string;
  readonly epoch: number;
  readonly frame: number;
  readonly sampleRate: number;
  readonly perfSec: number;
  readonly state: AudioTimeState;
  readonly valid: boolean;
}

export function createTimeAnchor(
  contextId: string,
  sampleRate: number,
  frame = 0,
  perfSec = 0,
  epoch = 1,
  state: AudioTimeState = 'running',
): TimeAnchor {
  const sr = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 48000;
  const safeFrame = Number.isFinite(frame) && frame >= 0 ? Math.floor(frame) : 0;
  const safePerf = Number.isFinite(perfSec) ? perfSec : 0;
  return Object.freeze({
    contextId: String(contextId || 'default'),
    epoch: Math.max(1, Math.floor(Number.isFinite(epoch) ? epoch : 1)),
    frame: safeFrame,
    sampleRate: sr,
    perfSec: safePerf,
    state,
    valid: state === 'running',
  });
}

export function invalidateTimeAnchor(anchor: TimeAnchor, nextState: AudioTimeState = anchor.state): TimeAnchor {
  return Object.freeze({
    ...anchor,
    epoch: anchor.epoch + 1,
    state: nextState,
    valid: false,
  });
}

export function interpolateTimeSec(
  anchor: TimeAnchor,
  nowPerfSec: number,
  currentSampleRate = anchor.sampleRate,
  currentState: AudioTimeState = anchor.state,
): { readonly sec: number; readonly invalidated: boolean; readonly epoch: number } {
  const baseSec = anchor.frame / anchor.sampleRate;
  if (currentState !== 'running' || !anchor.valid || currentSampleRate !== anchor.sampleRate) {
    return Object.freeze({
      sec: baseSec,
      invalidated: currentSampleRate !== anchor.sampleRate || currentState !== anchor.state,
      epoch: anchor.epoch,
    });
  }
  const dt = Number.isFinite(nowPerfSec) ? Math.max(0, nowPerfSec - anchor.perfSec) : 0;
  return Object.freeze({
    sec: baseSec + dt,
    invalidated: false,
    epoch: anchor.epoch,
  });
}

// ============================================================================
// Contract 3: Material (id, revision, dirty span, channel-ref identity, recipe)
// ============================================================================

export interface MaterialDirtySpan {
  readonly start: number;
  readonly end: number;
  readonly channelMask: number;
}

export interface MaterialDescriptor {
  readonly id: string;
  readonly revision: number;
  readonly sampleRate: number;
  readonly frames: number;
  readonly channelCount: number;
  readonly left: Float32Array | null;
  readonly right: Float32Array | null;
}

export function createMaterialDescriptor(input: {
  readonly id?: string;
  readonly revision?: number;
  readonly sampleRate?: number;
  readonly frames?: number;
  readonly channels?: readonly (Float32Array | null | undefined)[];
}): MaterialDescriptor {
  const chs = Array.isArray(input.channels) ? input.channels : [];
  const left = chs[0] instanceof Float32Array ? chs[0] : null;
  const right = chs[1] instanceof Float32Array ? chs[1] : null;
  const channelCount = right ? 2 : left ? 1 : 0;
  const frames = Number.isFinite(input.frames) && (input.frames as number) >= 0
    ? Math.floor(input.frames as number)
    : (left ? left.length : 0);
  const sampleRate = Number.isFinite(input.sampleRate) && (input.sampleRate as number) > 0
    ? (input.sampleRate as number)
    : 48000;
  return Object.freeze({
    id: String(input.id || 'material'),
    revision: Number.isFinite(input.revision) ? Math.floor(input.revision as number) : 0,
    sampleRate,
    frames,
    channelCount,
    left,
    right,
  });
}

export function isSameMaterialRevision(a: MaterialDescriptor | null | undefined, b: MaterialDescriptor | null | undefined): boolean {
  if (!a || !b) return false;
  return a.id === b.id
    && a.revision === b.revision
    && a.frames === b.frames
    && a.sampleRate === b.sampleRate
    && a.channelCount === b.channelCount
    && a.left === b.left
    && a.right === b.right;
}

export function normalizeDirtySpan(start: number, end: number, frames: number, channelMask = 3): MaterialDirtySpan {
  const maxFrames = Math.max(0, Math.floor(Number.isFinite(frames) ? frames : 0));
  const lo = Math.max(0, Math.min(maxFrames, Math.floor(Number.isFinite(start) ? start : 0)));
  const hi = Math.max(lo, Math.min(maxFrames, Math.ceil(Number.isFinite(end) ? end : lo)));
  return Object.freeze({ start: lo, end: hi, channelMask: channelMask & 3 });
}

export function deriveMaterialCacheKey(
  desc: MaterialDescriptor,
  rangeStart: number,
  rangeEnd: number,
  algoVersion: string,
  paramsKey = '',
): string {
  return [
    desc.id,
    desc.revision,
    desc.sampleRate,
    desc.channelCount,
    Math.floor(rangeStart),
    Math.floor(rangeEnd),
    String(algoVersion || 'v1'),
    String(paramsKey || ''),
  ].join('|');
}

export interface OfflineOperatorRecipe {
  readonly kind: 'deterministic-recipe' | 'frozen-audio';
  readonly operator: string;
  readonly kernelVersion: string;
  readonly inputMaterialId: string;
  readonly inputRevision: number;
  readonly params: Readonly<Record<string, number | string | boolean>>;
  readonly seed: number;
  readonly frozenOutputHash: string | null;
}

const DETERMINISTIC_OPERATORS = new Set(['stretch-hybrid-v1', 'extract-3band-v1', 'morph-2d-v1']);

export function createOfflineRecipe(input: {
  readonly operator: string;
  readonly kernelVersion: string;
  readonly inputMaterialId: string;
  readonly inputRevision: number;
  readonly params: Record<string, number | string | boolean>;
  readonly seed?: number;
  readonly statefulPlugin?: boolean;
  readonly frozenOutputHash?: string | null;
}): OfflineOperatorRecipe {
  const deterministic = !input.statefulPlugin && DETERMINISTIC_OPERATORS.has(input.operator);
  return Object.freeze({
    kind: deterministic ? 'deterministic-recipe' : 'frozen-audio',
    operator: String(input.operator || 'unknown'),
    kernelVersion: String(input.kernelVersion || '1'),
    inputMaterialId: String(input.inputMaterialId || ''),
    inputRevision: Math.floor(Number.isFinite(input.inputRevision) ? input.inputRevision : 0),
    params: Object.freeze({ ...(input.params || {}) }),
    seed: Math.floor(Number.isFinite(input.seed) ? (input.seed as number) : 0),
    frozenOutputHash: typeof input.frozenOutputHash === 'string' && input.frozenOutputHash ? input.frozenOutputHash : null,
  });
}

// ============================================================================
// Contract 4: Voice (idempotent lifecycle ledger for single-voice-per-trigger)
// ============================================================================

export interface VoiceLedgerEntry {
  readonly voiceId: string;
  readonly providerId: string;
  readonly lane: string;
  readonly keyId: string;
  readonly hz: number;
  readonly startFrame: number;
  readonly stop: () => void;
}

export interface VoiceLifecycleLedger {
  accept(entry: Omit<VoiceLedgerEntry, 'voiceId'>): VoiceLedgerEntry;
  stop(lane: string, keyId: string): boolean;
  allOff(lane?: string): number;
  panic(): number;
  activeCount(lane?: string): number;
}

export function createVoiceLifecycleLedger(): VoiceLifecycleLedger {
  const active = new Map<string, VoiceLedgerEntry>();
  let seq = 0;

  const stopOne = (key: string): boolean => {
    const rec = active.get(key);
    if (!rec) return false;
    active.delete(key);
    try { rec.stop(); } catch {}
    return true;
  };

  return Object.freeze({
    accept(entry) {
      const k = `${entry.lane}:${entry.keyId}`;
      if (active.has(k)) stopOne(k);
      const voiceId = `${entry.providerId}:${k}:${++seq}`;
      const record: VoiceLedgerEntry = Object.freeze({ ...entry, voiceId });
      active.set(k, record);
      return record;
    },
    stop(lane, keyId) {
      return stopOne(`${lane}:${keyId}`);
    },
    allOff(lane) {
      let stopped = 0;
      for (const k of [...active.keys()]) {
        if (!lane || k.startsWith(`${lane}:`)) {
          if (stopOne(k)) stopped++;
        }
      }
      return stopped;
    },
    panic() {
      let stopped = 0;
      for (const k of [...active.keys()]) {
        if (stopOne(k)) stopped++;
      }
      return stopped;
    },
    activeCount(lane) {
      if (!lane) return active.size;
      let count = 0;
      for (const rec of active.values()) if (rec.lane === lane) count++;
      return count;
    },
  });
}

// ============================================================================
// Contract 5: NativeRPC Inventory + XSPC v1 canonical binary codec/validator
// ============================================================================

export interface NativeRpcRouteContract {
  readonly path: string;
  readonly maxBodyBytes: number;
  readonly requiresToken: boolean;
  readonly binaryMagic: string | null;
  readonly cancellable: boolean;
}

const MIB = 1024 * 1024;

export const NATIVE_RPC_INVENTORY: readonly NativeRpcRouteContract[] = Object.freeze([
  Object.freeze({ path: '/__xen_save', maxBodyBytes: 512 * MIB, requiresToken: true, binaryMagic: null, cancellable: false }),
  Object.freeze({ path: '/__xen_buffer', maxBodyBytes: 256 * MIB, requiresToken: true, binaryMagic: null, cancellable: false }),
  Object.freeze({ path: '/__xen_blob', maxBodyBytes: 256 * MIB, requiresToken: true, binaryMagic: null, cancellable: false }),
  Object.freeze({ path: '/__xen_dsp_stretch', maxBodyBytes: 256 * MIB, requiresToken: true, binaryMagic: 'XSTR', cancellable: true }),
  Object.freeze({ path: '/__xen_dsp_morph', maxBodyBytes: 512 * MIB, requiresToken: true, binaryMagic: 'XMRP', cancellable: true }),
  Object.freeze({ path: '/__xen_dsp_extract', maxBodyBytes: 512 * MIB, requiresToken: true, binaryMagic: 'XEXT', cancellable: true }),
  Object.freeze({ path: '/__xen_dsp_timbre', maxBodyBytes: 512 * MIB, requiresToken: true, binaryMagic: 'XTMB', cancellable: true }),
  Object.freeze({ path: '/__xen_dsp_spectrogram', maxBodyBytes: 512 * MIB, requiresToken: true, binaryMagic: 'XSPC', cancellable: true }),
  Object.freeze({ path: '/__xen_encode_flac', maxBodyBytes: 512 * MIB, requiresToken: true, binaryMagic: null, cancellable: false }),
  Object.freeze({ path: '/__xen_decode', maxBodyBytes: 512 * MIB, requiresToken: true, binaryMagic: null, cancellable: false }),
  Object.freeze({ path: '/__xen_vst_render', maxBodyBytes: 512 * MIB, requiresToken: true, binaryMagic: null, cancellable: true }),
]);

export interface XspcV1Header {
  readonly flags: number;
  readonly channels: number;
  readonly fftSize: number;
  readonly sampleRate: number;
  readonly pcmOffset: number;
  readonly pcmLen: number;
  readonly start: number;
  readonly span: number;
  readonly width: number;
  readonly height: number;
  readonly laneH: number;
  readonly vlo: number;
  readonly vhi: number;
}

export const XSPC_HEADER_BYTES = 64;

export function encodeXspcV1(header: XspcV1Header, pcmChannels: readonly Float32Array[]): ArrayBuffer {
  const ch = header.channels;
  const pcmLen = header.pcmLen;
  const totalBytes = XSPC_HEADER_BYTES + ch * pcmLen * 4;
  const buf = new ArrayBuffer(totalBytes);
  const u8 = new Uint8Array(buf);
  const dv = new DataView(buf);
  u8[0] = 0x58; u8[1] = 0x53; u8[2] = 0x50; u8[3] = 0x43; // "XSPC"
  dv.setUint32(4, 1, true);
  dv.setUint32(8, header.flags >>> 0, true);
  dv.setUint32(12, ch >>> 0, true);
  dv.setUint32(16, header.fftSize >>> 0, true);
  dv.setFloat64(20, header.sampleRate, true);
  dv.setInt32(28, header.pcmOffset | 0, true);
  dv.setInt32(32, pcmLen | 0, true);
  dv.setInt32(36, header.start | 0, true);
  dv.setInt32(40, header.span | 0, true);
  dv.setUint32(44, header.width >>> 0, true);
  dv.setUint32(48, header.height >>> 0, true);
  dv.setUint32(52, header.laneH >>> 0, true);
  dv.setFloat32(56, header.vlo, true);
  dv.setFloat32(60, header.vhi, true);
  let off = XSPC_HEADER_BYTES;
  for (let c = 0; c < ch; c++) {
    const src = pcmChannels[c];
    const dst = new Float32Array(buf, off, pcmLen);
    if (src && pcmLen > 0) dst.set(src.subarray(0, Math.min(src.length, pcmLen)));
    off += pcmLen * 4;
  }
  return buf;
}

export function validateXspcV1Buffer(buf: ArrayBuffer | Uint8Array): {
  readonly ok: boolean;
  readonly error: string | null;
  readonly header: XspcV1Header | null;
} {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (bytes.byteLength < XSPC_HEADER_BYTES) {
    return Object.freeze({ ok: false, error: 'spectrogram payload too small', header: null });
  }
  if (bytes[0] !== 0x58 || bytes[1] !== 0x53 || bytes[2] !== 0x50 || bytes[3] !== 0x43) {
    return Object.freeze({ ok: false, error: 'bad spectrogram magic', header: null });
  }
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = dv.getUint32(4, true);
  if (version !== 1) return Object.freeze({ ok: false, error: 'unsupported spectrogram version', header: null });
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
  const vlo = dv.getFloat32(56, true);
  const vhi = dv.getFloat32(60, true);

  if (channels < 1 || channels > 2) return Object.freeze({ ok: false, error: 'invalid channel count', header: null });
  if (fftSize < 1024 || fftSize > 8192 || (fftSize & (fftSize - 1)) !== 0) {
    return Object.freeze({ ok: false, error: 'invalid fftSize', header: null });
  }
  if (!Number.isFinite(sampleRate) || sampleRate < 8000 || sampleRate > 384000) {
    return Object.freeze({ ok: false, error: 'invalid sampleRate', header: null });
  }
  if (width < 1 || width > 8192 || height < 1 || height > 4096 || laneH < 1 || laneH > Math.floor(height / channels)) {
    return Object.freeze({ ok: false, error: 'invalid spectrogram dimensions', header: null });
  }
  if (span < 1 || pcmLen < 0) return Object.freeze({ ok: false, error: 'invalid span or pcmLen', header: null });
  const packed = (flags & 1) !== 0;
  if (packed && pcmLen !== width * fftSize) {
    return Object.freeze({ ok: false, error: 'packed pcmLen mismatch', header: null });
  }
  const expected = XSPC_HEADER_BYTES + channels * pcmLen * 4;
  if (bytes.byteLength !== expected) {
    return Object.freeze({ ok: false, error: 'spectrogram payload byte length mismatch', header: null });
  }
  return Object.freeze({
    ok: true,
    error: null,
    header: Object.freeze({ flags, channels, fftSize, sampleRate, pcmOffset, pcmLen, start, span, width, height, laneH, vlo, vhi }),
  });
}

// ============================================================================
// A03 Focus & Gesture Arbitrator (Space / Undo precedence & pointer ownership)
// ============================================================================

export type FocusTier = 'text-or-dialog' | 'pointer-gesture' | 'active-editor' | 'visible-room';

export interface FocusActionContext {
  readonly action: 'space' | 'undo' | 'redo';
  readonly inTextInputOrDialog?: boolean;
  readonly activeEditorId?: string | null;
  readonly visibleRoomId?: string | null;
}

export interface FocusArbitrator {
  acquirePointer(ownerId: string, pointerId: number): boolean;
  releasePointer(ownerId?: string, reason?: string): boolean;
  currentPointerOwner(): { readonly ownerId: string; readonly pointerId: number } | null;
  resolveTarget(ctx: FocusActionContext): { readonly tier: FocusTier; readonly ownerId: string | null };
}

export function createFocusArbitrator(): FocusArbitrator {
  let pointerOwner: { readonly ownerId: string; readonly pointerId: number } | null = null;

  return Object.freeze({
    acquirePointer(ownerId, pointerId) {
      if (!ownerId || typeof ownerId !== 'string') return false;
      if (pointerOwner && pointerOwner.ownerId !== ownerId) return false;
      pointerOwner = Object.freeze({ ownerId, pointerId });
      return true;
    },
    releasePointer(ownerId) {
      if (!pointerOwner) return false;
      if (ownerId && pointerOwner.ownerId !== ownerId) return false;
      pointerOwner = null;
      return true;
    },
    currentPointerOwner() {
      return pointerOwner;
    },
    resolveTarget(ctx) {
      if (ctx.inTextInputOrDialog) {
        return Object.freeze({ tier: 'text-or-dialog', ownerId: 'text-or-dialog' });
      }
      if (pointerOwner) {
        return Object.freeze({ tier: 'pointer-gesture', ownerId: pointerOwner.ownerId });
      }
      if (ctx.activeEditorId) {
        return Object.freeze({ tier: 'active-editor', ownerId: ctx.activeEditorId });
      }
      return Object.freeze({ tier: 'visible-room', ownerId: ctx.visibleRoomId ?? null });
    },
  });
}

// ============================================================================
// A03 AudioContext Inventory & Preview Lease Registry
// ============================================================================

export type AudioContextKind = 'live' | 'preview' | 'offline' | 'mediastream';

export interface AudioContextRegistrationInput {
  readonly owner: string;
  readonly kind: AudioContextKind;
  readonly sampleRate?: number;
  readonly sinkId?: string;
}

export interface AudioContextDiagnosticEntry {
  readonly id: string;
  readonly owner: string;
  readonly kind: AudioContextKind;
  readonly sampleRate: number;
  readonly sinkId: string;
  readonly createdAtMs: number;
  readonly durationMs: number;
  readonly closed: boolean;
  readonly leases: readonly string[];
}

export interface AudioContextLease {
  readonly leaseId: string;
  readonly owner: string;
  release(): boolean;
}

export interface AudioContextRegistry {
  register(ctx: object, input: AudioContextRegistrationInput): AudioContextDiagnosticEntry;
  acquireLease(ctx: object, leaseOwner: string): AudioContextLease;
  canClose(ctx: object, requester?: string): boolean;
  safeClose(ctx: object, requester?: string): { readonly closed: boolean; readonly remainingLeases: readonly string[] };
  snapshot(): { readonly activeCount: number; readonly entries: readonly AudioContextDiagnosticEntry[] };
}

export function createAudioContextRegistry(nowFn?: () => number): AudioContextRegistry {
  const now = typeof nowFn === 'function' ? nowFn : () => Date.now();
  interface RecordState {
    id: string;
    owner: string;
    kind: AudioContextKind;
    sampleRate: number;
    sinkId: string;
    createdAtMs: number;
    closedAtMs: number | null;
    leases: Map<string, string>;
  }
  const byCtx = new WeakMap<object, RecordState>();
  const ring: RecordState[] = [];
  let nextId = 1;
  let nextLease = 1;

  function toDiag(rec: RecordState): AudioContextDiagnosticEntry {
    const end = rec.closedAtMs ?? now();
    return Object.freeze({
      id: rec.id,
      owner: rec.owner,
      kind: rec.kind,
      sampleRate: rec.sampleRate,
      sinkId: rec.sinkId,
      createdAtMs: rec.createdAtMs,
      durationMs: Math.max(0, end - rec.createdAtMs),
      closed: rec.closedAtMs !== null,
      leases: Object.freeze(Array.from(rec.leases.values())),
    });
  }

  function ensureRecord(ctx: object, fallbackOwner: string): RecordState {
    let rec = byCtx.get(ctx);
    if (!rec) {
      const c = ctx as { sampleRate?: number; sinkId?: string };
      rec = {
        id: `actx-${nextId++}`,
        owner: fallbackOwner,
        kind: 'preview',
        sampleRate: Number.isFinite(c?.sampleRate) && (c.sampleRate as number) > 0 ? (c.sampleRate as number) : 48000,
        sinkId: typeof c?.sinkId === 'string' && c.sinkId ? c.sinkId : 'default',
        createdAtMs: now(),
        closedAtMs: null,
        leases: new Map(),
      };
      byCtx.set(ctx, rec);
      ring.push(rec);
      if (ring.length > 64) ring.shift();
    }
    return rec;
  }

  return Object.freeze({
    register(ctx, input) {
      const existing = byCtx.get(ctx);
      if (existing) {
        if (input.kind === 'live') existing.kind = 'live';
        if (Number.isFinite(input.sampleRate) && (input.sampleRate as number) > 0) {
          existing.sampleRate = input.sampleRate as number;
        }
        if (typeof input.sinkId === 'string' && input.sinkId) existing.sinkId = input.sinkId;
        return toDiag(existing);
      }
      const c = ctx as { sampleRate?: number; sinkId?: string };
      const rec: RecordState = {
        id: `actx-${nextId++}`,
        owner: String(input.owner || 'unknown'),
        kind: input.kind || 'preview',
        sampleRate: Number.isFinite(input.sampleRate ?? c?.sampleRate) && ((input.sampleRate ?? c?.sampleRate) as number) > 0
          ? ((input.sampleRate ?? c?.sampleRate) as number)
          : 48000,
        sinkId: typeof (input.sinkId ?? c?.sinkId) === 'string' && (input.sinkId ?? c?.sinkId)
          ? String(input.sinkId ?? c?.sinkId)
          : 'default',
        createdAtMs: now(),
        closedAtMs: null,
        leases: new Map(),
      };
      byCtx.set(ctx, rec);
      ring.push(rec);
      if (ring.length > 64) ring.shift();
      return toDiag(rec);
    },
    acquireLease(ctx, leaseOwner) {
      const rec = ensureRecord(ctx, leaseOwner || 'preview');
      const leaseId = `lease-${nextLease++}`;
      const owner = String(leaseOwner || 'preview');
      rec.leases.set(leaseId, owner);
      let released = false;
      return Object.freeze({
        leaseId,
        owner,
        release() {
          if (released) return false;
          released = true;
          return rec.leases.delete(leaseId);
        },
      });
    },
    canClose(ctx, requester) {
      const rec = byCtx.get(ctx);
      if (!rec || rec.closedAtMs !== null) return false;
      if (rec.kind === 'live' && requester && requester !== rec.owner) return false;
      for (const holder of rec.leases.values()) {
        if (!requester || holder !== requester) return false;
      }
      return true;
    },
    safeClose(ctx, requester) {
      const rec = byCtx.get(ctx);
      if (!rec) {
        try { (ctx as { close?: () => void }).close?.(); } catch { /* ignore */ }
        return Object.freeze({ closed: true, remainingLeases: Object.freeze([]) });
      }
      if (requester) {
        for (const [lid, holder] of Array.from(rec.leases.entries())) {
          if (holder === requester) rec.leases.delete(lid);
        }
      }
      const remaining = Array.from(rec.leases.values());
      const liveProtected = rec.kind === 'live' && !!requester && requester !== rec.owner;
      if (rec.closedAtMs !== null || liveProtected || remaining.length > 0) {
        return Object.freeze({ closed: false, remainingLeases: Object.freeze(remaining) });
      }
      rec.closedAtMs = now();
      try { (ctx as { close?: () => void }).close?.(); } catch { /* ignore */ }
      return Object.freeze({ closed: true, remainingLeases: Object.freeze([]) });
    },
    snapshot() {
      const entries = ring.map(toDiag);
      const activeCount = entries.filter((e) => !e.closed).length;
      return Object.freeze({ activeCount, entries: Object.freeze(entries) });
    },
  });
}

// ============================================================================
// A04 Deterministic Offline Recipe Reproducibility Verifier
// ============================================================================

export interface OfflineRecipeVerification {
  readonly ok: boolean;
  readonly kind: 'deterministic-recipe' | 'frozen-audio';
  readonly reason: string | null;
  readonly maxAbsDiff: number;
  readonly channelCount: number;
  readonly frames: number;
  readonly recipeKey: string;
}

export function verifyOfflineRecipeReproducibility(
  recipe: OfflineOperatorRecipe,
  renderFn: (r: OfflineOperatorRecipe) => readonly Float32Array[],
  tolerance = 0,
): OfflineRecipeVerification {
  const recipeKey = `${recipe.operator}@${recipe.kernelVersion}:${recipe.inputMaterialId}#${recipe.inputRevision}:seed=${recipe.seed}:${JSON.stringify(recipe.params)}`;
  if (recipe.kind !== 'deterministic-recipe') {
    return Object.freeze({
      ok: false,
      kind: 'frozen-audio',
      reason: 'stateful-or-non-deterministic',
      maxAbsDiff: Infinity,
      channelCount: 0,
      frames: 0,
      recipeKey,
    });
  }
  const passA = renderFn(recipe);
  const passB = renderFn(recipe);
  if (!Array.isArray(passA) || !Array.isArray(passB) || passA.length === 0 || passA.length !== passB.length) {
    return Object.freeze({
      ok: false,
      kind: 'deterministic-recipe',
      reason: 'channel-count-mismatch',
      maxAbsDiff: Infinity,
      channelCount: passA?.length ?? 0,
      frames: 0,
      recipeKey,
    });
  }
  const frames = passA[0]?.length ?? 0;
  let maxAbsDiff = 0;
  for (let ch = 0; ch < passA.length; ch++) {
    const a = passA[ch];
    const b = passB[ch];
    if (!a || !b || a.length !== frames || b.length !== frames) {
      return Object.freeze({
        ok: false,
        kind: 'deterministic-recipe',
        reason: 'frame-length-mismatch',
        maxAbsDiff: Infinity,
        channelCount: passA.length,
        frames,
        recipeKey,
      });
    }
    for (let i = 0; i < frames; i++) {
      const d = Math.abs(a[i] - b[i]);
      if (!Number.isFinite(d)) {
        return Object.freeze({
          ok: false,
          kind: 'deterministic-recipe',
          reason: 'non-finite-sample',
          maxAbsDiff: Infinity,
          channelCount: passA.length,
          frames,
          recipeKey,
        });
      }
      if (d > maxAbsDiff) maxAbsDiff = d;
    }
  }
  const ok = maxAbsDiff <= Math.max(0, tolerance);
  return Object.freeze({
    ok,
    kind: 'deterministic-recipe',
    reason: ok ? null : 'drift-exceeds-tolerance',
    maxAbsDiff,
    channelCount: passA.length,
    frames,
    recipeKey,
  });
}

