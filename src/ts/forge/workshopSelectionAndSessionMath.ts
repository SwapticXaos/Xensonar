/**
 * Forge Donor Workshop — Pure Selection, Rasterization, Planning & Session Framing Math
 *
 * Extracted from `src/rooms/03_lab_donor_workshop_panels.js`.
 * Zero DOM, zero Canvas2D, zero WebAudio, zero `Blob`/`File`, zero `any`.
 */

import type {
  DualDonorPlan,
  DualDonorSettings,
  LinkReport,
  MaterialRun,
  SpectrumHeat,
  WaveformPeaks,
  WorkshopControl,
  WorkshopRecipe,
  WorkshopSelection,
} from './dualDonor';

export interface WorkshopSelectionSource {
  readonly monoSamples: Float32Array;
  readonly leftSamples?: Float32Array | null;
  readonly rightSamples?: Float32Array | null;
  readonly sampleRate: number;
  readonly importStartSec: number;
  readonly importDurationSec: number;
}

export interface WorkshopSelectionModel {
  readonly bodyV3?: {
    readonly sourceChannelIndex?: number;
    readonly eventStartSec?: number;
  } | null;
  readonly hybrid?: {
    readonly samples: Float32Array;
    readonly sampleRate: number;
  };
}

export interface FrameDecisionLike {
  readonly reasons?: readonly string[] | null;
}

export interface PreviewProgressView {
  readonly text: string;
  readonly progress: number | null;
}

export interface DualDonorSessionPcmEntry {
  readonly slot: 'A' | 'B' | 'result' | 'carrier-grid';
  readonly sampleRate?: number;
  readonly length: number;
  readonly revision?: string;
  readonly duration?: number;
  readonly pcmRevision: string;
}

export interface DualDonorSessionInput {
  readonly plan: DualDonorPlan;
  readonly settings?: DualDonorSettings;
  readonly sources: {
    readonly A?: {
      readonly samples: Float32Array;
      readonly sampleRate: number;
      readonly duration: number;
      readonly revision?: string;
    } | null;
    readonly B?: {
      readonly samples: Float32Array;
      readonly sampleRate: number;
      readonly duration: number;
      readonly revision?: string;
    } | null;
  };
  readonly result?: {
    readonly samples: Float32Array;
    readonly sampleRate: number;
    readonly duration: number;
    readonly revision?: string;
    readonly manifest?: unknown;
  } | null;
  readonly carrier?: {
    readonly spectralSnapshot?: ArrayLike<number> | Float32Array | null;
    readonly [key: string]: unknown;
  } | null;
  readonly workbench?: WorkshopRecipe | null;
  readonly combination?: Record<string, unknown> | null;
  readonly renderContext?: { readonly workbench: unknown; readonly combination: unknown } | null;
}

export interface DualDonorSessionPayloadParts {
  readonly magic: Uint8Array;
  readonly headerLengthBytes: ArrayBuffer;
  readonly headerBytes: Uint8Array;
  readonly pcmBuffers: Float32Array[];
}

export interface ParsedSessionPcmSlot {
  readonly slot: 'A' | 'B' | 'result' | 'carrier-grid';
  readonly samples: Float32Array;
  readonly sampleRate?: number;
  readonly length: number;
  readonly revision?: string;
  readonly pcmRevision: string;
}

export interface ParsedDualDonorSessionFrame {
  readonly header: Record<string, unknown>;
  readonly slots: ParsedSessionPcmSlot[];
}

const DECISION_REASON_NAMES: Readonly<Record<string, string>> = {
  'source-state': 'Audible source state in the sound atlas',
  manual: 'Allowed by direct window selection or marking',
  outside: 'Outside the selected material windows',
  evolving: 'Allowed in varying motion',
  accepted: 'Similarity accepted',
  attack: 'Before the measured attack end',
  tail: 'Beyond the analysis boundary',
  quiet: 'Level below 8%',
  pitch: 'Pitch confidence too low',
  air: 'Aperiodicity outside donor tolerance',
  shape: 'Spectral shape outside donor tolerance',
};

const XDS1_MAGIC_UINT32 = 1480872753; // "XDS1" big-endian
const MAX_SESSION_BYTES = 72 * 1024 * 1024;
const MAX_HEADER_BYTES = 12 * 1024 * 1024;
const MAX_PCM_SAMPLES = 12e6;

/**
 * Resolves the active donor channel slice and analyzed event bounds for the Workshop view.
 */
export function computeWorkshopSelection(
  source: WorkshopSelectionSource,
  model: WorkshopSelectionModel,
  materialPilot: boolean
): WorkshopSelection {
  const preferred =
    model.bodyV3?.sourceChannelIndex === 1 ? source.rightSamples : source.leftSamples;
  const pcm = preferred?.length ? preferred : source.monoSamples;
  const start = Math.max(0, Math.round(source.importStartSec * source.sampleRate));
  const end = Math.min(
    pcm.length,
    start + Math.round(source.importDurationSec * source.sampleRate)
  );
  const duration = (end - start) / source.sampleRate;
  return {
    samples: pcm.subarray(start, end),
    sampleRate: source.sampleRate,
    duration,
    eventStart: materialPilot ? 0 : (model.bodyV3?.eventStartSec ?? 0),
    eventDuration: materialPilot
      ? duration
      : model.hybrid ? model.hybrid.samples.length / model.hybrid.sampleRate : duration,
  };
}

/**
 * Converts a scalar magnitude heatmap into RGBA8 pixels using the Forge 66 dB inferno-like ramp.
 */
export function rasterizeHeatmapRgba(
  heat: SpectrumHeat,
  out: Uint8ClampedArray
): Uint8ClampedArray {
  const maxVal = Math.max(1e-12, heat.maximum);
  const values = heat.values;
  const count = Math.min(values.length, out.length >>> 2);
  for (let i = 0; i < count; i++) {
    const db = 20 * Math.log10(Math.max(1e-12, values[i]) / maxVal);
    const t = Math.max(0, Math.min(1, (db + 66) / 66));
    const offset = i * 4;
    out[offset] = Math.round(10 + 245 * t * t);
    out[offset + 1] = Math.round(18 + 185 * Math.sin(t * Math.PI * 0.7));
    out[offset + 2] = Math.round(35 + 130 * Math.sin(t * Math.PI));
    out[offset + 3] = 255;
  }
  return out;
}

/**
 * Builds a fixed-stride min/max/peak summary pyramid for fast waveform range queries.
 */
export function buildWaveformIndex(samples: Float32Array, step = 128): WaveformPeaks {
  const stride = Math.max(1, Math.floor(step));
  const count = Math.ceil(samples.length / stride);
  const min = new Float32Array(count);
  const max = new Float32Array(count);
  let peak = 0;
  for (let block = 0; block < count; block++) {
    let lo = 0;
    let hi = 0;
    const first = block * stride;
    const last = Math.min(samples.length, first + stride);
    for (let i = first; i < last; i++) {
      const s = samples[i];
      if (s < lo) lo = s;
      if (s > hi) hi = s;
      const abs = Math.abs(s);
      if (abs > peak) peak = abs;
    }
    min[block] = lo;
    max[block] = hi;
  }
  return { step: stride, min, max, peak };
}

/**
 * Queries the lowest and highest sample in `[a, b)` in O(blocks) time using a waveform pyramid.
 */
export function queryWaveformRange(
  samples: Float32Array,
  index: WaveformPeaks,
  a: number,
  b: number
): [number, number] {
  const step = index.step;
  const n = samples.length;
  const start = Math.max(0, Math.min(n, a));
  const end = Math.max(start, Math.min(n, b));
  let low = 0;
  let high = 0;
  const firstBlock = Math.min(index.min.length, Math.ceil(start / step));
  const endBlock = Math.min(index.min.length, Math.floor(end / step));
  const firstEnd = Math.min(end, firstBlock * step);
  for (let i = start; i < firstEnd; i++) {
    const s = samples[i];
    if (s < low) low = s;
    if (s > high) high = s;
  }
  for (let j = firstBlock; j < endBlock; j++) {
    if (index.min[j] < low) low = index.min[j];
    if (index.max[j] > high) high = index.max[j];
  }
  for (let i = Math.max(firstEnd, endBlock * step); i < end; i++) {
    const s = samples[i];
    if (s < low) low = s;
    if (s > high) high = s;
  }
  return [low, high];
}

/**
 * Nearest-neighbor RGBA8 rasterizer for the Carrier Miniature spectral preview.
 */
export function rasterizeCarrierMiniatureRgba(
  src: Float32Array | ArrayLike<number>,
  iw: number,
  ih: number,
  w: number,
  top: number,
  active: boolean,
  out: Uint8ClampedArray
): Uint8ClampedArray {
  const cR = active ? 38 : 213;
  const cG = active ? 186 : 102;
  const cB = active ? 171 : 48;
  for (let y = 0; y < top; y++) {
    const sy = Math.min(ih - 1, ((y * ih) / top) | 0) * iw;
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const sx = Math.min(iw - 1, ((x * iw) / w) | 0);
      const raw = src[sy + sx] || 0;
      const v = raw <= 0 ? 0 : raw >= 1 ? 1 : raw;
      const idx = (row + x) * 4;
      out[idx] = (7 + v * cR + 0.5) | 0;
      out[idx + 1] = (15 + v * cG + 0.5) | 0;
      out[idx + 2] = (26 + v * cB + 0.5) | 0;
      out[idx + 3] = 255;
    }
  }
  return out;
}

/**
 * Explains why a donor analysis frame may or may not be used.
 */
export function formatDecisionText(decision: FrameDecisionLike | null | undefined): string {
  const reasons = decision?.reasons;
  if (!reasons) return 'No decision data for this frame.';
  return reasons.map((r) => DECISION_REASON_NAMES[r] ?? r).join(' \u00B7 ');
}

/**
 * Computes the human-readable progress status while a Workshop preview is rendering.
 */
export function describePreviewProgress(
  runtimePhase: string,
  renderProgress: number | undefined,
  pending: boolean,
  plannedRuns: readonly MaterialRun[] | null | undefined,
  sourceWindowCount: number,
  analysisFrameCount: number
): PreviewProgressView | null {
  if (!pending && runtimePhase !== 'rendering') return null;
  const runs = plannedRuns ?? [];
  const voices = new Set(runs.map((run) => run.voice)).size;
  const facts =
    runs.length +
    ' carrier runs \u00B7 ' +
    voices +
    ' voices \u00B7 ' +
    sourceWindowCount +
    ' source windows';
  const p =
    runtimePhase === 'rendering' && typeof renderProgress === 'number' && Number.isFinite(renderProgress)
      ? Math.max(0, Math.min(1, renderProgress))
      : null;
  let label: string;
  if (p === null || p < 0.02) {
    label = 'Preparing: mapping donor to current carrier figure \u00B7 ' + facts;
  } else if (p < 0.06) {
    label = 'Preparing donor model \u00B7 ' + analysisFrameCount + ' analysis frames available';
  } else if (p < 0.08) {
    label = 'Preparing material plan for transfer \u00B7 ' + facts;
  } else if (p < 1) {
    label = 'Computing sound transfer \u00B7 approx. ' + Math.floor(p * 20) * 5 + ' % \u00B7 ' + facts;
  } else {
    label = 'Audio buffer computed \u00B7 sending to playback \u00B7 ' + facts;
  }
  return { text: label, progress: p };
}

/**
 * Builds the ordered list of donor workshop slider descriptors for the current donor kind & mode.
 */
export function buildWorkbenchControlDescriptors(
  hybridKind: string | null | undefined,
  sourceMode: boolean
): WorkshopControl[] {
  const periodic = hybridKind === 'periodic';
  const texture = hybridKind === 'texture';
  const mk = (
    label: string,
    name: string,
    min: number,
    max: number,
    help: string,
    step?: number,
    unit?: string
  ): WorkshopControl => ({
    label,
    name,
    min,
    max,
    ...(step !== undefined ? { step } : {}),
    ...(unit !== undefined ? { unit } : {}),
    help,
  });
  return [
    mk(
      'Projection \u00B7 Partial Structure \u2194 Canvas',
      'mapping',
      0,
      1,
      'Auto follows the analysis suggestion and figure width. You can override this assumption with the control.'
    ),
    mk(
      'Preserve resonances',
      'resonance',
      0,
      1,
      periodic
        ? 'Periodic donor \u00B7 active resonance correction.'
        : 'Inactive for this donor \u00B7 requires periodic material.'
    ),
    mk(
      'Donor spectrum preserved \u00B7 experiment',
      'sourceSpectrum',
      0,
      1,
      '0 = exactly the previous sound. Higher values retain more of the original donor frequencies instead of cutting them with the carrier canvas. Pitch, glissandi and voices remain carrier-controlled. Noise components may also become more pronounced.',
      0.05
    ),
    mk(
      'Original motion preserved \u00B7 experiment',
      'sourceMotion',
      0,
      1,
      periodic
        ? '0 = previous normalization. 1 = preserve natural vibrato and source pitch motion relative to the carrier melody; playback remains tied to source motion. To isolate the effect, set Donor Spectrum to 1 and Material Motion to Forward.'
        : 'The source was not recognized as stably tonal: this experiment does not change pitch mapping here.',
      0.05
    ),
    mk(
      'Scale peak neighbourhood \u00B7 experiment',
      'spectralCohesion',
      0,
      1,
      '0 = previous sound. 1 = when transposing, frequency spacings immediately around spectral peaks shift proportionally too. This may preserve rough or complex sounds differently, but can also create blur. Active only in this experimental listening mode.',
      0.05
    ),
    mk(
      'Resonance position',
      'formant',
      -12,
      12,
      periodic
        ? 'Shifts resonance correction.'
        : 'Inactive for this donor \u00B7 requires periodic material.',
      0.5,
      ' st'
    ),
    mk('Spectral width', 'spread', 0.5, 2, 'Affects the broad-area component.'),
    mk(
      sourceMode ? 'Body Change Speed' : 'Material motion',
      'motion',
      0,
      3,
      sourceMode
        ? 'Motion only: pace of slow, phase-compatible loop changes. 0 holds the same body.'
        : '0 holds the source position.'
    ),
    mk(
      sourceMode ? 'Preferred source position' : 'Start position in window',
      'position',
      0,
      1,
      sourceMode
        ? 'When seam quality is similar, prefer a loop body closer to this source position.'
        : 'Start center within the yellow FFT-safe span for each carrier run.'
    ),
    mk(
      'Noise Component Weight',
      'noise',
      0,
      2,
      texture
        ? 'Texture: no separate partial structure. Energy correction can balance relative weighting.'
        : 'Relative weight; total energy is compensated.'
    ),
    mk(
      'Weight tonal parts',
      'tonal',
      0,
      2,
      texture
        ? 'Texture: no separate partial structure; effect may be absent.'
        : 'Weight around partial frequencies; not an isolated tonal stem.'
    ),
    mk('Balance Donor Level', 'dynamics', 0, 1, '0 retains more microdynamics.'),
    mk(
      'Shorten Windows',
      'detail',
      0.25,
      1,
      'Powers of two: full, half or quarter length of the selected window rule.',
      0.25
    ),
  ];
}

/**
 * Formats the sorted unique FFT window sizes currently planned or rendered for the runs.
 */
export function formatWindowSummaryText(
  runs: readonly MaterialRun[],
  sampleRate: number,
  isRendered: boolean
): string {
  if (!runs.length) return 'Window sizes appear once the figure contains a carrier run.';
  const sizes = Array.from(
    new Set(
      runs
        .map((r) => r.workbenchRead?.size)
        .filter((size): size is number => typeof size === 'number')
    )
  ).sort((a, b) => a - b);
  const details = sizes
    .map(
      (n) =>
        n +
        ' Samples / ' +
        ((n / sampleRate) * 1e3).toFixed(1) +
        ' ms \u00B7 grid ' +
        (sampleRate / n).toFixed(1) +
        ' Hz'
    )
    .join(' \u00B7 ');
  return 'Actual ' + details + ' \u00B7 ' + (isRendered ? 'gerendert' : 'geplant');
}

/**
 * Deterministic 64-bit dual-lane FNV/xxHash PCM content revision tag (`pcm64:<len>:<h1>:<h2>`).
 */
export function computePortableRevision(bytes: Uint8Array): string {
  let a = 2166136261;
  let b = 2246822519;
  for (let i = 0; i < bytes.length; i++) {
    a = Math.imul(a ^ bytes[i], 16777619);
    b = Math.imul(b ^ bytes[i], 3266489917);
  }
  return 'pcm64:' + bytes.length + ':' + (a >>> 0).toString(16) + ':' + (b >>> 0).toString(16);
}

/**
 * Encodes an XDS1 Dual Donor session header and ordered Float32 payloads without DOM Blob APIs.
 */
export function buildDualDonorSessionParts(
  value: DualDonorSessionInput
): DualDonorSessionPayloadParts {
  const entries: DualDonorSessionPcmEntry[] = [];
  const pcmBuffers: Float32Array[] = [];
  const slots: readonly ('A' | 'B' | 'result')[] = ['A', 'B', 'result'];
  for (const slot of slots) {
    const s = slot === 'result' ? value.result : value.sources[slot];
    if (s) {
      entries.push({
        slot,
        sampleRate: s.sampleRate,
        length: s.samples.length,
        revision: s.revision,
        duration: s.duration,
        pcmRevision: computePortableRevision(
          new Uint8Array(s.samples.buffer, s.samples.byteOffset, s.samples.byteLength)
        ),
      });
      pcmBuffers.push(s.samples);
    }
  }
  const grid = value.carrier?.spectralSnapshot
    ? new Float32Array(value.carrier.spectralSnapshot)
    : null;
  if (grid) {
    entries.push({
      slot: 'carrier-grid',
      length: grid.length,
      pcmRevision: computePortableRevision(new Uint8Array(grid.buffer)),
    });
    pcmBuffers.push(grid);
  }
  const headerObj = {
    schema: 'xensonar-dual-donor-session-v2',
    plan: value.plan,
    settings: value.settings,
    carrier: value.carrier ? { ...value.carrier, spectralSnapshot: null } : null,
    workbench: value.workbench ?? null,
    combination: value.combination ?? null,
    stateContractVersion: 3,
    renderContext: value.renderContext ?? null,
    resultManifest: value.result?.manifest ?? null,
    resultRevision: value.result?.revision ?? null,
    pcm: entries,
  };
  const headerBytes = new TextEncoder().encode(JSON.stringify(headerObj));
  const headerLengthBytes = new ArrayBuffer(4);
  new DataView(headerLengthBytes).setUint32(0, headerBytes.length, true);
  return {
    magic: new Uint8Array([88, 68, 83, 49]),
    headerLengthBytes,
    headerBytes,
    pcmBuffers,
  };
}

/**
 * Parses and validates an XDS1 binary container into its header object and validated Float32 slots.
 */
export function parseDualDonorSessionFrame(bytes: ArrayBuffer): ParsedDualDonorSessionFrame {
  function fail(msg: string): never {
    throw new Error(msg);
  }
  if (bytes.byteLength > MAX_SESSION_BYTES || bytes.byteLength < 12) fail('Invalid session size.');
  const view = new DataView(bytes);
  if (view.getUint32(0, false) !== XDS1_MAGIC_UINT32) fail('Not a Dual Donor audio session.');
  const headerLen = view.getUint32(4, true);
  if (headerLen > MAX_HEADER_BYTES || headerLen + 8 > bytes.byteLength) {
    fail('Invalid session header.');
  }
  const parsed: unknown = JSON.parse(
    new TextDecoder().decode(new Uint8Array(bytes, 8, headerLen))
  );
  if (!parsed || typeof parsed !== 'object') fail('Unsupported audio session.');
  const header = parsed as Record<string, unknown>;
  if (
    header.schema !== 'xensonar-dual-donor-session-v1' &&
    header.schema !== 'xensonar-dual-donor-session-v2'
  ) {
    fail('Unsupported audio session.');
  }
  const rawPcm = Array.isArray(header.pcm) ? header.pcm : null;
  if (!rawPcm) fail('Invalid session audio.');
  const seenSlots = new Set<string>();
  const slots: ParsedSessionPcmSlot[] = [];
  let offset = 8 + headerLen;
  for (const item of rawPcm) {
    const { slot, length, sampleRate, pcmRevision, revision } = (item ?? {}) as Record<
      string,
      unknown
    >;
    const isGrid = slot === 'carrier-grid';
    const validSlot = slot === 'A' || slot === 'B' || slot === 'result' || isGrid;
    if (
      !validSlot ||
      typeof length !== 'number' ||
      !Number.isSafeInteger(length) ||
      length < (isGrid ? 1 : 256) ||
      length > MAX_PCM_SAMPLES ||
      (!isGrid && !(typeof sampleRate === 'number' && sampleRate >= 8e3 && sampleRate <= 192e3)) ||
      offset + length * 4 > bytes.byteLength
    ) {
      fail('Invalid session audio.');
    }
    if (seenSlots.has(slot)) fail('Duplicate session audio.');
    seenSlots.add(slot);
    const samples = new Float32Array(bytes.slice(offset, offset + length * 4));
    offset += length * 4;
    for (let i = 0; i < samples.length; i++) {
      if (!Number.isFinite(samples[i])) fail('Session contains invalid audio.');
    }
    slots.push({
      slot,
      samples,
      sampleRate: typeof sampleRate === 'number' ? sampleRate : undefined,
      length,
      revision: typeof revision === 'string' ? revision : undefined,
      pcmRevision: typeof pcmRevision === 'string' ? pcmRevision : '',
    });
  }
  if (offset !== bytes.byteLength) fail('Unexpected trailing session data.');
  return { header, slots };
}

/**
 * Formats per-link pitch & onset alignment summary text shown beneath the Dual Donor hybrid.
 */
export function formatDualDonorAnalysisText(
  analysis: readonly LinkReport[] | null | undefined
): string {
  if (!Array.isArray(analysis) || !analysis.length) return '';
  const pitch = (side: LinkReport['A'] | null | undefined): string =>
    side?.f0 ? Math.round(side.f0) + ' Hz' : 'no stable pitch';
  return analysis
    .map(
      (link, idx) =>
        'Connection ' +
        (idx + 1) +
        ': A ' +
        pitch(link.A) +
        ' \u00B7 B ' +
        pitch(link.B) +
        (link.alignment === 'events'
          ? ' \u00B7 attacks A/B ' +
            link.A.onsets +
            '/' +
            link.B.onsets +
            (link.A.onsets && link.B.onsets ? ', ' + link.matchedOnsets + ' aligned' : '')
          : ' \u00B7 linear time')
    )
    .join('  \u00B7  ');
}
