/**
 * Wave Editor UI — Pure Transfer, Transport, Export, Pitch/Time & Detail Repair Math.
 * Zero DOM, zero WebAudio, zero Canvas2D, zero `any`.
 * Compiled into `js-015d-xen-chunk-wave-editor-ui` and exposed as `__XenTs_waveTransferAndTransportMath`.
 */

export interface SendMaskMetrics {
  readonly hasMask: boolean;
  readonly startSec: number;
  readonly endSec: number;
  readonly durationSec: number;
  readonly startFrame: number;
  readonly endFrame: number;
  readonly sampleRate: number;
}

export interface SendScopeGates {
  readonly full: boolean;
  readonly hasMask: boolean;
  readonly lenSec: number;
  readonly what: 'track' | 'mask';
  readonly pinkBars: number;
  readonly pinkOk: boolean;
  readonly sampleOk: boolean;
  readonly donorOk: boolean;
  readonly rangeText: string;
  readonly pinkMeta: string;
  readonly mtMeta: string;
  readonly sampleMeta: string;
  readonly donorMeta: string;
}

export interface FrameRange {
  readonly start: number;
  readonly end: number;
}

export interface PitchTimeValidationOk {
  readonly ok: true;
  readonly padFrames: number;
  readonly totalPadded: number;
  readonly picked: readonly number[];
}

export interface PitchTimeValidationErr {
  readonly ok: false;
  readonly notice: string;
}

export type PitchTimeValidation = PitchTimeValidationOk | PitchTimeValidationErr;

export interface DetailRepairSettings {
  readonly clarity: number;
  readonly tone: number;
  readonly attack: number;
  readonly tails: number;
  readonly gaps: number;
  readonly auto?: boolean;
}

export interface DetailRepairValidationOk {
  readonly ok: true;
  readonly linked: boolean;
  readonly auto: boolean;
  readonly base: number;
  readonly picked: readonly number[];
}

export interface DetailRepairValidationErr {
  readonly ok: false;
  readonly notice: string;
}

export type DetailRepairValidation = DetailRepairValidationOk | DetailRepairValidationErr;

export interface DetailRepairMatchStats {
  readonly start: number;
  readonly end: number;
  readonly confidence: number;
}

function clampNum(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function fmtNum(v: number, d: number): string {
  return Number.isFinite(v) ? v.toFixed(d) : '0';
}

export function computeSendMaskMetrics(
  selStart: number,
  selEnd: number,
  frames: number,
  sampleRate: number,
  bridgeHasMask: boolean,
  bridgeMaskStartSec: number,
  bridgeMaskSec: number
): SendMaskMetrics {
  const sr = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 44100;
  if (frames > 0 && Number.isFinite(selStart) && Number.isFinite(selEnd) && selEnd > selStart) {
    const startSec = selStart / sr;
    const endSec = selEnd / sr;
    return {
      hasMask: true,
      startSec,
      endSec,
      durationSec: Math.max(0, endSec - startSec),
      startFrame: selStart,
      endFrame: selEnd,
      sampleRate: sr,
    };
  }
  if (bridgeHasMask && Number.isFinite(bridgeMaskSec) && bridgeMaskSec > 0) {
    const startSec = Number.isFinite(bridgeMaskStartSec) ? bridgeMaskStartSec : 0;
    const durationSec = bridgeMaskSec;
    return {
      hasMask: true,
      startSec,
      endSec: startSec + durationSec,
      durationSec,
      startFrame: Math.round(startSec * sr),
      endFrame: Math.round((startSec + durationSec) * sr),
      sampleRate: sr,
    };
  }
  return {
    hasMask: false,
    startSec: 0,
    endSec: 0,
    durationSec: 0,
    startFrame: 0,
    endFrame: 0,
    sampleRate: sr,
  };
}

export function computeSendScopeGates(
  full: boolean,
  fullSec: number,
  m: SendMaskMetrics,
  maskBars: number,
  maxPinkBars: number,
  isScratch: boolean
): SendScopeGates {
  const safeFull = Number.isFinite(fullSec) && fullSec > 0 ? fullSec : 0;
  const hasMask = full ? safeFull > 0 : m.hasMask && m.durationSec > 0;
  const lenSec = full ? safeFull : m.durationSec;
  const what: 'track' | 'mask' = full ? 'track' : 'mask';
  const mb = Number.isFinite(maskBars) && maskBars > 0 ? maskBars : 0;
  const maxB = Number.isFinite(maxPinkBars) && maxPinkBars > 0 ? maxPinkBars : 64;
  const pinkBars = mb > 0 && m.durationSec > 0 ? (mb * lenSec) / (full ? m.durationSec : lenSec || 1) : 0;
  const pinkOk = !(pinkBars > maxB + 1e-6);
  const sampleOk = hasMask && lenSec <= 5;
  const donorOk = hasMask && lenSec >= 0.025 && lenSec <= 8;
  const who = full ? 'Track' : 'Mask';

  const rangeText = full
    ? safeFull > 0
      ? `Full track · ${fmtNum(safeFull, 2)} s`
      : 'No audio loaded'
    : hasMask
      ? `Purple mask · ${fmtNum(m.startSec, 2)} s → ${fmtNum(m.endSec, 2)} s (${fmtNum(m.durationSec, 2)} s)`
      : 'No purple mask range selected';

  const pinkMeta = pinkOk
    ? 'Melodic Loop · direct audio lane'
    : `Too long for the Melodic Loop (${fmtNum(pinkBars, 1)} bars · max ${maxB})`;

  const mtMeta = full
    ? isScratch
      ? 'Room V · new track from the whole Scratchpad'
      : 'Room V · new track · whole track, song parts included'
    : hasMask
      ? 'Room V · new track from the mask'
      : 'Select a purple mask — or switch to Full Track';

  const sampleMeta = !hasMask
    ? 'Select a purple mask (≤ 5.0 s)'
    : sampleOk
      ? 'Melodic Loop · Wave Starter · Particles'
      : `${who} too long (${fmtNum(lenSec, 2)} s · max 5.0 s)`;

  const donorMeta = !hasMask
    ? 'Select a purple mask (25 ms – 8.0 s)'
    : lenSec < 0.025
      ? `${who} too short (min 25 ms)`
      : donorOk
        ? 'Save timbre reference in Donor Library'
        : `${who} too long (${fmtNum(lenSec, 2)} s · max 8.0 s)`;

  return {
    full,
    hasMask,
    lenSec,
    what,
    pinkBars,
    pinkOk,
    sampleOk,
    donorOk,
    rangeText,
    pinkMeta,
    mtMeta,
    sampleMeta,
    donorMeta,
  };
}

export function computeSeekTargetRange(
  sec: number,
  sampleRate: number,
  totalFrames: number,
  selStart: number,
  selEnd: number,
  hasActiveSelection: boolean,
  mode: string,
  transportEndFrame: number
): FrameRange | null {
  if (!Number.isFinite(sec) || !Number.isFinite(totalFrames) || totalFrames <= 0) return null;
  const sr = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 44100;
  const from = clampNum(Math.round(sec * sr), 0, Math.max(0, totalFrames - 1));
  const insideMask = hasActiveSelection && selEnd > selStart && from >= selStart && from < selEnd;
  const to = insideMask
    ? mode === 'chain' && transportEndFrame >= selEnd
      ? Math.min(totalFrames, transportEndFrame)
      : Math.min(totalFrames, selEnd)
    : totalFrames;
  return { start: from, end: to };
}

export function computeSpectralHotSwapFrame(
  currentAudioTime: number,
  startAudioTime: number,
  startFrame: number,
  endFrame: number,
  sampleRate: number
): number | null {
  const sr = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 44100;
  const elapsed = Math.max(0, currentAudioTime - startAudioTime);
  const curFrame = clampNum(
    Math.round(startFrame + elapsed * sr),
    startFrame,
    Math.max(startFrame, endFrame - 1)
  );
  if (curFrame >= endFrame - Math.round(sr * 0.03)) return null;
  return curFrame;
}

export function computeWorkStateSignature(
  docId: string,
  docRevision: number,
  fxSignature: string,
  paintDirty: boolean,
  sessionId: string | number,
  sessionVersion: number,
  layerCount: number,
  bypassPreview: boolean
): string {
  const spSig = paintDirty
    ? `${sessionId || 0}:${sessionVersion || 0}:${layerCount || 0}:${bypassPreview ? 1 : 0}`
    : 'clean';
  return `${docId}|${docRevision}|${spSig}|${fxSignature}`;
}

export function computeHasUnsavedWork(
  paintDirty: boolean,
  nodeCount: number,
  historyPastCount: number,
  cleanRevision: number | null | undefined,
  docRevision: number,
  lastSentWorkSig: string,
  currentWorkSig: string
): boolean {
  const dirty = !!(paintDirty || nodeCount > 0 || (historyPastCount > 0 && cleanRevision !== docRevision));
  if (!dirty) return false;
  if (lastSentWorkSig && lastSentWorkSig === currentWorkSig) return false;
  return true;
}

export function sliceChannelsWithEdgeFades(
  channels: readonly Float32Array[],
  start: number,
  end: number,
  sampleRate: number
): { readonly channels: Float32Array[]; readonly frames: number; readonly fadeFrames: number } {
  const sr = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 44100;
  const avail = channels[0]?.length ?? 0;
  const cStart = clampNum(Math.floor(start), 0, avail);
  const cEnd = clampNum(Math.ceil(end), cStart, avail);
  const frames = Math.max(1, cEnd - cStart);
  const fade = Math.min(Math.round(sr * 0.003), frames >> 2);
  const sliced = channels.map((ch) => {
    const out = ch.slice(cStart, cEnd);
    if (cStart > 0 && fade > 0) {
      for (let i = 0; i < fade; i += 1) out[i] *= (i + 0.5) / fade;
    }
    if (cEnd < avail && fade > 0) {
      for (let i = 0; i < fade; i += 1) out[frames - 1 - i] *= (i + 0.5) / fade;
    }
    return out;
  });
  return { channels: sliced, frames, fadeFrames: fade };
}

export function computeExportCropRange(
  scope: string,
  totalFrames: number,
  selStart: number,
  selEnd: number
): { readonly ok: true; readonly range: FrameRange } | { readonly ok: false; readonly notice: string } {
  if (scope !== 'crop') {
    return { ok: true, range: { start: 0, end: totalFrames } };
  }
  if (!Number.isFinite(selStart) || !Number.isFinite(selEnd) || selEnd <= selStart) {
    return {
      ok: false,
      notice: 'Crop export requires an active purple selection — select a range or switch to Full.',
    };
  }
  const range: FrameRange = {
    start: clampNum(Math.round(selStart), 0, Math.max(0, totalFrames - 1)),
    end: clampNum(Math.round(selEnd), 1, totalFrames),
  };
  if (range.end <= range.start) {
    return { ok: false, notice: 'Selected crop range is empty.' };
  }
  return { ok: true, range };
}

export function sanitizeExportBaseName(activeWorkspace: string, sourceLabel: string | null | undefined): string {
  const raw = activeWorkspace === 'scratch' ? 'XenSonar_Scratchpad' : sourceLabel || 'XenSonar';
  return raw.replace(/[^\p{L}\p{N}_.-]/gu, '_');
}

export function validatePitchTimeRequest(
  p: number,
  s: number,
  useXS: boolean,
  hasOfflineEngine: boolean,
  rangeFrames: number,
  sampleRate: number,
  channelCount: number,
  selectedChannel: string
): PitchTimeValidation {
  if (!Number.isFinite(p) || !Number.isFinite(s)) {
    return {
      ok: false,
      notice:
        'Pitch: a ratio (3/2, 7:4) or cents (50, -1200). Length: a factor (2, 0.5) or a ratio (3/2).',
    };
  }
  if (Math.abs(p - 1) < 1e-6 && Math.abs(s - 1) < 1e-6) {
    return { ok: false, notice: 'Pitch 0 cents and length × 1: nothing to do.' };
  }
  if (useXS) {
    if (s < 0.125 || s > 8 || p < 0.25 || p > 4) {
      return {
        ok: false,
        notice: 'Out of range (XS Hybrid): length between ⅛ and 8, pitch between ¼ and 4.',
      };
    }
  } else if (s < 0.25 || s > 4 || p < 0.25 || p > 4 || p * s < 0.25 || p * s > 4) {
    return {
      ok: false,
      notice:
        'Out of range: pitch and length each between ¼ and 4, and pitch × length between ¼ and 4 (two octaves of granular shift).',
    };
  }
  if (!useXS && !hasOfflineEngine) {
    return { ok: false, notice: 'The pitch engine is not available in this build.' };
  }
  if (rangeFrames < Math.round(0.05 * sampleRate)) {
    return { ok: false, notice: 'Select at least 50 ms for Pitch / Time.' };
  }
  const picked: number[] =
    selectedChannel === 'all' || channelCount < 2
      ? Array.from({ length: channelCount }, (_, i) => i)
      : [selectedChannel === 'R' ? 1 : 0];
  if (Math.abs(s - 1) >= 1e-6 && picked.length !== channelCount) {
    return { ok: false, notice: 'A new length applies to both channels: choose L+R first.' };
  }
  const padFrames = Math.round(0.3 * sampleRate);
  const totalPadded = rangeFrames + 2 * padFrames;
  const most = Math.max(totalPadded, Math.round(totalPadded * s));
  if (useXS) {
    const per = totalPadded * (3 + Math.max(1, s * p) + Math.max(1, s));
    if (per * picked.length > 2.4e8) {
      const sec = Math.floor(
        2.4e8 / picked.length / (3 + Math.max(1, s * p) + Math.max(1, s)) / sampleRate - 0.6
      );
      return {
        ok: false,
        notice: `XS Hybrid takes up to about ${sec} s of ${picked.length > 1 ? 'stereo' : 'one channel'} at these factors in one pass: select a shorter range.`,
      };
    }
  } else if (2 * (2 * most * picked.length * 4) + 1048576 > 48 * 1024 * 1024) {
    const sec = Math.floor(47e6 / (16 * picked.length) / sampleRate / Math.max(1, s) - 0.6);
    return {
      ok: false,
      notice: `Pitch / Time takes up to about ${sec} s of ${picked.length > 1 ? 'stereo' : 'one channel'} at this length factor in one pass: select a shorter range.`,
    };
  }
  return { ok: true, padFrames, totalPadded, picked };
}

export function buildMirroredPaddingChannels(
  channels: readonly Float32Array[],
  picked: readonly number[],
  start: number,
  end: number,
  padFrames: number,
  sampleRate: number
): Float32Array[] {
  const len = end - start;
  const total = len + 2 * padFrames;
  const n = channels[0]?.length ?? 0;
  const taper = Math.round(0.12 * sampleRate);
  const mirror = (idx: number): number => {
    if (n < 2) return 0;
    const period = 2 * (n - 1);
    let m = idx % period;
    if (m < 0) m += period;
    return m < n ? m : period - m;
  };
  return picked.map((c) => {
    const x = channels[c];
    const out = new Float32Array(total);
    out.set(x.subarray(start, end), padFrames);
    for (let d = 1; d <= padFrames; d += 1) {
      const w =
        taper > 0 && d > padFrames - taper
          ? 0.5 + 0.5 * Math.cos((Math.PI * (d - (padFrames - taper))) / taper)
          : 1;
      out[padFrames - d] = x[mirror(start - d)] * w;
      out[padFrames + len - 1 + d] = x[mirror(end - 1 + d)] * w;
    }
    return out;
  });
}

export function spliceResampledChannels(
  origChannels: readonly Float32Array[],
  renderedPicked: readonly Float32Array[],
  picked: readonly number[],
  start: number,
  end: number,
  padFrames: number,
  timeScale: number,
  sampleRate: number
): { readonly channels: Float32Array[]; readonly newLen: number } {
  const origFrames = origChannels[0]?.length ?? 0;
  const oldLen = end - start;
  const newLen = Math.max(1, Math.round(oldLen * timeScale));
  const off = Math.round(padFrames * timeScale);
  const fade = Math.min(Math.round(0.005 * sampleRate), newLen >> 2, oldLen >> 2);
  const channels = origChannels.map((orig, c) => {
    const k = picked.indexOf(c);
    if (k < 0) return orig;
    const chData = renderedPicked[k];
    const chOff = Math.min(Math.max(0, off), Math.max(0, chData.length - newLen));
    const part = chData.subarray(chOff, Math.min(chData.length, chOff + newLen));
    const out = new Float32Array(origFrames - oldLen + newLen);
    out.set(orig.subarray(0, start));
    out.set(part, start);
    if (part.length < newLen) {
      const hold = part.length ? part[part.length - 1] : 0;
      out.fill(hold, start + part.length, start + newLen);
    }
    out.set(orig.subarray(end), start + newLen);
    if (start > 0 && fade > 0) {
      for (let i = 0; i < fade; i += 1) {
        const u = 0.5 - 0.5 * Math.cos((Math.PI * (i + 0.5)) / fade);
        out[start + i] = orig[start + i] * (1 - u) + out[start + i] * u;
      }
    }
    if (end < origFrames && fade > 0) {
      for (let i = 0; i < fade; i += 1) {
        const u = 0.5 - 0.5 * Math.cos((Math.PI * (i + 0.5)) / fade);
        const at = start + newLen - fade + i;
        out[at] = out[at] * (1 - u) + orig[end - fade + i] * u;
      }
    }
    return out;
  });
  return { channels, newLen };
}

export function formatPitchTimeSummary(
  p: number,
  s: number,
  oldLen: number,
  newLen: number,
  sampleRate: number,
  useXS: boolean,
  xsBackend: string,
  useFormant: boolean,
  attacks: number,
  whole: boolean
): { readonly status: string; readonly notice: string } {
  const cents = 1200 * Math.log2(p);
  const pChanged = Math.abs(p - 1) >= 1e-6;
  const sChanged = Math.abs(s - 1) >= 1e-6;
  const what =
    (pChanged ? `pitch ${cents >= 0 ? '+' : ''}${fmtNum(cents, 1)} cents (× ${fmtNum(p, 4)})` : '') +
    (pChanged && sChanged ? ', ' : '') +
    (sChanged
      ? `length × ${fmtNum(s, 4)} (${fmtNum(oldLen / sampleRate, 2)} → ${fmtNum(newLen / sampleRate, 2)} s, pitch kept)`
      : '');
  const how = useXS
    ? ` — XS-2 Hybrid${xsBackend}${useFormant && pChanged ? ', formant locked' : ''}${attacks > 0 ? `, ${attacks} attack${attacks === 1 ? '' : 's'} kept` : ''}`
    : ' — Granular';
  return {
    status: `Pitch / Time: ${what}${how}`,
    notice: `${whole ? 'Whole file: ' : 'Selection: '}${what}${how}. Undo brings the original back.`,
  };
}

export function validateDetailRepairRequest(
  selStart: number,
  selEnd: number,
  docFrames: number,
  sampleRate: number,
  channelCount: number,
  selectedChannel: string,
  sourceMode: string,
  offsetText: string,
  origChannelCount: number,
  origSampleRate: number,
  origFrames: number,
  settings: DetailRepairSettings
): DetailRepairValidation {
  if (selEnd <= selStart) {
    return { ok: false, notice: 'Select audio to repair.' };
  }
  const gapsOnly =
    !!settings.gaps && !settings.clarity && !settings.attack && !settings.tone && !settings.tails;
  const linked = !gapsOnly && sourceMode !== 'none';
  const manual = linked && sourceMode === 'offset';
  const auto = linked && sourceMode === 'auto';
  const base = manual ? Math.round(Number(offsetText) * sampleRate) : selStart;
  if (linked && (origChannelCount <= 0 || origSampleRate !== sampleRate)) {
    return { ok: false, notice: 'No matching original sample rate. Choose Standalone.' };
  }
  if (linked && !auto && !manual && origFrames !== docFrames) {
    return {
      ok: false,
      notice: 'Duration changed. Choose Find passage, set the original start or choose Standalone.',
    };
  }
  if (
    linked &&
    !auto &&
    (base < 0 || !Number.isFinite(base) || (manual && !offsetText) || base + selEnd - selStart > origFrames)
  ) {
    return { ok: false, notice: 'The selected passage does not fit at this position in the original.' };
  }
  if (!settings.clarity && !settings.attack && !settings.gaps && (!linked || (!settings.tone && !settings.tails))) {
    return { ok: false, notice: 'Raise an active repair control first.' };
  }
  const picked: number[] =
    selectedChannel === 'all' || channelCount === 1
      ? Array.from({ length: channelCount }, (_, i) => i)
      : [selectedChannel === 'R' ? 1 : 0];
  return { ok: true, linked, auto, base, picked };
}

export function formatDetailRepairSummary(
  match: DetailRepairMatchStats | null | undefined,
  linked: boolean,
  base: number,
  sampleRate: number,
  gaps: number,
  deltaDb: number | null | undefined
): string {
  const sr = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 44100;
  const location = match
    ? `Original ${(match.start / sr).toFixed(3)}–${(match.end / sr).toFixed(3)} s · similarity ${Math.round(match.confidence * 100)}%`
    : linked
      ? `Original at ${(base / sr).toFixed(3)} s`
      : 'Standalone';
  return `${location} · ${gaps} gaps bridged · ${deltaDb == null ? 'no difference' : `Δ RMS ${deltaDb.toFixed(1)} dB relative to edit`}`;
}

export function attenuateChannelsForMatch(
  audio: readonly Float32Array[],
  comparison: readonly Float32Array[],
  levelDb: number
): { readonly audio: readonly Float32Array[]; readonly comparison: readonly Float32Array[] } {
  const scale = Math.pow(10, -Math.abs(levelDb) / 20);
  const scaleSet = (chs: readonly Float32Array[]): Float32Array[] =>
    chs.map((ch) => {
      const out = new Float32Array(ch.length);
      for (let i = 0; i < ch.length; i += 1) out[i] = ch[i] * scale;
      return out;
    });
  if (levelDb > 0) {
    return { audio: scaleSet(audio), comparison };
  }
  return { audio, comparison: scaleSet(comparison) };
}
