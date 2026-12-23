/* TS-MOD-11: Runtime Issue Reporter and Audio Pressure Map / Adaptive Bias Telemetry,
   brought back from src/runtime/01_instrument_state.js into strict TypeScript
   (reference: origin/reference/ts-400.2:src/core/audio/audioPressureMap.ts).
   Built by tools/ts_module.cjs into __XenTs_audioPressureMap.
   Zone: HOT/WARM (control-rate pressure accounting & witness snapshots). Zero DOM reads/writes. */

export const RUNTIME_ISSUE_EVENT = 'xensonar-runtime-issue';

export type RuntimeIssueSeverity = 'info' | 'warning' | 'error';

export interface RuntimeIssueInput {
  readonly domain: string;
  readonly code: string;
  readonly error?: unknown;
  readonly context?: unknown;
  readonly severity?: RuntimeIssueSeverity;
  readonly message?: string;
}

export interface RuntimeIssueRecord extends RuntimeIssueInput {
  readonly severity: RuntimeIssueSeverity;
  readonly message: string;
  readonly timestamp: number;
}

export function formatRuntimeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

export function reportRuntimeIssue(input: RuntimeIssueInput): void {
  const severity: RuntimeIssueSeverity = input.severity ?? 'error';
  const message = input.message ?? formatRuntimeError(input.error);
  const record: RuntimeIssueRecord = {
    ...input,
    severity,
    message,
    timestamp: Date.now(),
  };
  const log =
    severity === 'info'
      ? console.info
      : severity === 'warning'
        ? console.warn
        : console.error;
  log(`[xensonar][${input.domain}][${input.code}] ${message}`, {
    error: input.error,
    context: input.context,
  });
  if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent(RUNTIME_ISSUE_EVENT, { detail: record }));
  }
}

export function reportRuntimeError(
  domain: string,
  code: string,
  error?: unknown,
  context?: unknown,
): void {
  reportRuntimeIssue({ domain, code, error, context, severity: 'error' });
}

export const AUDIO_PRESSURE_SOURCES = [
  'root-follow-material-grain',
  'root-follow-sample-grain',
  'resident-elastic-grain',
  'particle-synth-tone',
  'particle-sample-tone',
  'resident-synth-tone',
  'resident-sample-tone',
  'room3-body-exciter',
  'scheduled-tone-oscillator',
  'noise-accent-buffer',
  'unknown',
] as const;

export type AudioPressureSource = (typeof AUDIO_PRESSURE_SOURCES)[number];

export const AUDIO_PRESSURE_EVENT_KINDS = [
  'buffer-source-start',
  'oscillator-start',
  'gain-node-create',
  'filter-node-create',
  'voice-admitted',
  'voice-deferred',
  'voice-rejected',
  'async-sample-late-start',
  'late-grain-dropped',
  'gate-open',
  'gate-close',
  'cleanup',
] as const;

export type AudioPressureEventKind = (typeof AUDIO_PRESSURE_EVENT_KINDS)[number];

export const AUDIO_PRESSURE_ADAPTIVE_ACTIONS = [
  'flush-reduced-to-5',
  'flush-reduced-to-4',
  'resident-reduced-to-1',
  'overflow-deferred',
  'transient-reduced-event',
  'transient-dropped-voice',
  'transient-send-gated',
  'root-follow-late-slice-resync',
  'keyboard-input-gliss-coalesced',
  'keyboard-input-wave-preview-suppressed',
  'keyboard-input-gliss-soft-attack',
  'keyboard-input-gliss-body-preserved',
  'keyboard-input-global-lane-protected',
  'keyboard-input-hold-repeat-coalesced',
  'keyboard-input-audio-ready-latched',
  'wave-starter-lane-admitted',
  'wave-starter-lane-essential',
  'wave-starter-lane-rejected',
  'wave-starter-lane-space-routed',
  'wave-starter-lane-deferred',
  'wave-starter-lane-flushed',
  'wave-starter-lane-micro-released',
  'wave-starter-lane-stale-dropped',
  'stable-rhythm-shadow-plan-built',
  'stable-rhythm-shadow-plan-empty',
  'stable-rhythm-shadow-plan-fault',
  'stationary-stale-dropped',
  'stable-rhythm-prefill-resynced',
  'stable-rhythm-prefill-capped',
  'stable-rhythm-beat-protection-armed',
  'stable-rhythm-protected-prefill-window',
  'stable-rhythm-wellenstarter-pulse-throttled-for-beat',
  'safe-envelope-stale-dropped',
  'safe-envelope-catchup-ramped',
  'safe-envelope-anchored',
] as const;

export type AudioPressureAdaptiveAction =
  | (typeof AUDIO_PRESSURE_ADAPTIVE_ACTIONS)[number]
  | 'root-follow-input-rate-limited'
  | 'root-follow-input-freeze-last-valid';

const ALL_ADAPTIVE_ACTION_KEYS: readonly AudioPressureAdaptiveAction[] = [
  ...AUDIO_PRESSURE_ADAPTIVE_ACTIONS,
  'root-follow-input-rate-limited',
  'root-follow-input-freeze-last-valid',
];

export type DominantAudioPressureSource =
  | 'root-follow-material-grains'
  | 'root-follow-sample-grains'
  | 'resident-elastic-grains'
  | 'scheduled-oscillators'
  | 'particle-resident-admission'
  | 'body-exciter'
  | 'async-sample-loading'
  | 'mixed'
  | 'quiet';

export const PRESSURE_BUCKET_MS = 250;
export const PRESSURE_LIVE_BUCKETS = 24;
export const PRESSURE_HISTORY_BUCKETS = 240;
export const PRESSURE_TIMELINE_WINDOW_MS = PRESSURE_BUCKET_MS * PRESSURE_HISTORY_BUCKETS;

export interface AudioPressureBucket {
  startMs: number;
  bySource: Record<AudioPressureSource, number>;
  byKind: Record<AudioPressureEventKind, number>;
  actions: Record<AudioPressureAdaptiveAction, number>;
  rootFollowMaterialBufferSourcesStarted: number;
  rootFollowMaterialGainNodesCreated: number;
  rootFollowMaterialLateGrainsDropped: number;
}

export interface AudioPressureHighWaterMarks {
  sincePerfMs: number;
  updatedAtPerfMs: number | null;
  peakPressureScore: number;
  peakBufferSourcesStartedPerSecond: number;
  peakOscillatorsStartedPerSecond: number;
  peakRootFollowMaterialGrainsPerSecond: number;
  peakRootFollowSampleGrainsPerSecond: number;
  peakResidentElasticGrainsPerSecond: number;
  peakScheduledToneOscillatorsPerSecond: number;
  peakVoiceDeferredPerSecond: number;
  peakVoiceRejectedPerSecond: number;
  peakAsyncSampleLateStartsPerSecond: number;
  peakLateGrainsDroppedPerSecond: number;
  peakDominantSource: DominantAudioPressureSource;
}

export interface RootFollowMaterialOps {
  readonly bufferSourceStarts: number;
  readonly gainNodeCreates: number;
  readonly lateGrainsDropped: number;
}

export interface AudioPressureSnapshot {
  readonly windowMs: number;
  readonly bucketMs: number;
  readonly pressureScore: number;
  readonly dominantSource: DominantAudioPressureSource;
  readonly bufferSourcesStartedPerSecond: number;
  readonly oscillatorsStartedPerSecond: number;
  readonly gainNodesCreatedPerSecond: number;
  readonly filterNodesCreatedPerSecond: number;
  readonly voiceAdmittedPerSecond: number;
  readonly voiceDeferredPerSecond: number;
  readonly voiceRejectedPerSecond: number;
  readonly asyncSampleLateStartsPerSecond: number;
  readonly lateGrainsDroppedPerSecond: number;
  readonly rootFollowMaterialGrainsPerSecond: number;
  readonly rootFollowMaterialBufferSourcesStartedPerSecond: number;
  readonly rootFollowMaterialGainNodesCreatedPerSecond: number;
  readonly rootFollowMaterialNodeOperationsPerSecond: number;
  readonly rootFollowMaterialLateGrainsDroppedPerSecond: number;
  readonly rootFollowSampleGrainsPerSecond: number;
  readonly residentElasticGrainsPerSecond: number;
  readonly particleSynthVoicesPerSecond: number;
  readonly particleSampleVoicesPerSecond: number;
  readonly residentSynthVoicesPerSecond: number;
  readonly residentSampleVoicesPerSecond: number;
  readonly room3BodyExciterVoicesPerSecond: number;
  readonly scheduledToneOscillatorsPerSecond: number;
  readonly noiseAccentBuffersPerSecond: number;
  readonly bySource: Partial<Record<AudioPressureSource, number>>;
  readonly byKind: Partial<Record<AudioPressureEventKind, number>>;
}

export interface AudioPressureTimelinePoint extends AudioPressureSnapshot {
  readonly startMs: number;
  readonly actions: Partial<Record<AudioPressureAdaptiveAction, number>>;
}

export interface AudioPressureTimeline {
  readonly windowMs: number;
  readonly bucketMs: number;
  readonly points: AudioPressureTimelinePoint[];
}

export interface AudioPressureCalibration {
  readonly pressureBias: number;
  readonly dominantSource: DominantAudioPressureSource;
  readonly rootFollowGrainPressure: number;
  readonly residentElasticPressure: number;
  readonly oscillatorPressure: number;
  readonly admissionPressure: number;
  readonly sampleLatePressure: number;
  readonly nativeAudioPressure: number;
}

export interface AudioPressureWitness {
  readonly snapshot750ms: AudioPressureSnapshot;
  readonly snapshot2000ms: AudioPressureSnapshot;
  readonly snapshot6000ms: AudioPressureSnapshot;
  readonly highWaterMarks: AudioPressureHighWaterMarks;
  readonly adaptiveActions: Record<AudioPressureAdaptiveAction, number>;
  readonly couplingTimeline60000ms: AudioPressureTimeline;
  readonly calibration: AudioPressureCalibration;
  readonly notes: string[];
}

export function getPressureNowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function createZeroSourceCounts(): Record<AudioPressureSource, number> {
  return {
    'root-follow-material-grain': 0,
    'root-follow-sample-grain': 0,
    'resident-elastic-grain': 0,
    'particle-synth-tone': 0,
    'particle-sample-tone': 0,
    'resident-synth-tone': 0,
    'resident-sample-tone': 0,
    'room3-body-exciter': 0,
    'scheduled-tone-oscillator': 0,
    'noise-accent-buffer': 0,
    unknown: 0,
  };
}

export function createZeroKindCounts(): Record<AudioPressureEventKind, number> {
  return {
    'buffer-source-start': 0,
    'oscillator-start': 0,
    'gain-node-create': 0,
    'filter-node-create': 0,
    'voice-admitted': 0,
    'voice-deferred': 0,
    'voice-rejected': 0,
    'async-sample-late-start': 0,
    'late-grain-dropped': 0,
    'gate-open': 0,
    'gate-close': 0,
    cleanup: 0,
  };
}

export function createZeroActionCounts(): Record<AudioPressureAdaptiveAction, number> {
  const counts = {} as Record<AudioPressureAdaptiveAction, number>;
  for (const key of ALL_ADAPTIVE_ACTION_KEYS) {
    counts[key] = 0;
  }
  return counts;
}

export function createHighWaterMarks(
  sincePerfMs: number = getPressureNowMs(),
): AudioPressureHighWaterMarks {
  return {
    sincePerfMs,
    updatedAtPerfMs: null,
    peakPressureScore: 0,
    peakBufferSourcesStartedPerSecond: 0,
    peakOscillatorsStartedPerSecond: 0,
    peakRootFollowMaterialGrainsPerSecond: 0,
    peakRootFollowSampleGrainsPerSecond: 0,
    peakResidentElasticGrainsPerSecond: 0,
    peakScheduledToneOscillatorsPerSecond: 0,
    peakVoiceDeferredPerSecond: 0,
    peakVoiceRejectedPerSecond: 0,
    peakAsyncSampleLateStartsPerSecond: 0,
    peakLateGrainsDroppedPerSecond: 0,
    peakDominantSource: 'quiet',
  };
}

export function createEmptyBucket(
  startMs: number = Number.NEGATIVE_INFINITY,
): AudioPressureBucket {
  return {
    startMs,
    bySource: createZeroSourceCounts(),
    byKind: createZeroKindCounts(),
    actions: createZeroActionCounts(),
    rootFollowMaterialBufferSourcesStarted: 0,
    rootFollowMaterialGainNodesCreated: 0,
    rootFollowMaterialLateGrainsDropped: 0,
  };
}

export function filterPositiveEntries<K extends string>(
  counts: Readonly<Record<K, number>>,
): Partial<Record<K, number>> {
  const out: Partial<Record<K, number>> = {};
  Object.entries(counts).forEach(([key, value]) => {
    if (typeof value === 'number' && value > 0) {
      out[key as K] = value;
    }
  });
  return out;
}

export function perSecond(count: number, windowSec: number): number {
  return windowSec > 0 ? count / windowSec : 0;
}

export function floorBucketStart(
  nowMs: number,
  bucketMs: number = PRESSURE_BUCKET_MS,
): number {
  return Math.floor(nowMs / bucketMs) * bucketMs;
}

export function classifyDominantPressureSource(metrics: {
  readonly rootFollowMaterialGrainsPerSecond: number;
  readonly rootFollowSampleGrainsPerSecond: number;
  readonly residentElasticGrainsPerSecond: number;
  readonly scheduledToneOscillatorsPerSecond: number;
  readonly particleSynthVoicesPerSecond: number;
  readonly residentSynthVoicesPerSecond: number;
  readonly room3BodyExciterVoicesPerSecond: number;
  readonly asyncSampleLateStartsPerSecond: number;
  readonly lateGrainsDroppedPerSecond: number;
  readonly voiceDeferredPerSecond: number;
  readonly voiceRejectedPerSecond: number;
}): DominantAudioPressureSource {
  const ranked: Array<[DominantAudioPressureSource, number]> = [
    [
      'root-follow-material-grains',
      Math.max(
        metrics.rootFollowMaterialGrainsPerSecond / 520,
        metrics.lateGrainsDroppedPerSecond / 72,
      ),
    ],
    ['root-follow-sample-grains', metrics.rootFollowSampleGrainsPerSecond / 420],
    ['resident-elastic-grains', metrics.residentElasticGrainsPerSecond / 360],
    ['scheduled-oscillators', metrics.scheduledToneOscillatorsPerSecond / 96],
    [
      'particle-resident-admission',
      (metrics.particleSynthVoicesPerSecond +
        metrics.residentSynthVoicesPerSecond +
        metrics.voiceDeferredPerSecond * 0.7 +
        metrics.voiceRejectedPerSecond) /
        72,
    ],
    ['body-exciter', metrics.room3BodyExciterVoicesPerSecond / 48],
    ['async-sample-loading', metrics.asyncSampleLateStartsPerSecond / 8],
  ];
  ranked.sort((a, b) => b[1] - a[1]);
  const [topSource, topScore] = ranked[0] ?? ['quiet', 0];
  const secondScore = ranked[1]?.[1] ?? 0;
  if (topScore < 0.12) return 'quiet';
  if (secondScore > 0.75 * topScore && secondScore > 0.16) return 'mixed';
  return topSource;
}

export function buildAudioPressureSnapshot(
  bySource: Readonly<Record<AudioPressureSource, number>>,
  byKind: Readonly<Record<AudioPressureEventKind, number>>,
  windowMs: number,
  includeMaps: boolean,
  ops: RootFollowMaterialOps = { bufferSourceStarts: 0, gainNodeCreates: 0, lateGrainsDropped: 0 },
): AudioPressureSnapshot {
  const windowSec = windowMs / 1000;
  const rfMatGrains = perSecond(bySource['root-follow-material-grain'], windowSec);
  const rfMatBufs = perSecond(ops.bufferSourceStarts, windowSec);
  const rfMatGains = perSecond(ops.gainNodeCreates, windowSec);
  const rfMatNodeOps = rfMatBufs + rfMatGains;
  const rfMatLate = perSecond(ops.lateGrainsDropped, windowSec);
  const rfSampleGrains = perSecond(bySource['root-follow-sample-grain'], windowSec);
  const resElasticGrains = perSecond(bySource['resident-elastic-grain'], windowSec);
  const particleSynth = perSecond(bySource['particle-synth-tone'], windowSec);
  const particleSample = perSecond(bySource['particle-sample-tone'], windowSec);
  const residentSynth = perSecond(bySource['resident-synth-tone'], windowSec);
  const residentSample = perSecond(bySource['resident-sample-tone'], windowSec);
  const bodyExciter = perSecond(bySource['room3-body-exciter'], windowSec);
  const schedOsc = perSecond(bySource['scheduled-tone-oscillator'], windowSec);
  const noiseAccent = perSecond(bySource['noise-accent-buffer'], windowSec);

  const bufStarts = perSecond(byKind['buffer-source-start'], windowSec);
  const oscStarts = perSecond(byKind['oscillator-start'], windowSec);
  const gainCreates = perSecond(byKind['gain-node-create'], windowSec);
  const filterCreates = perSecond(byKind['filter-node-create'], windowSec);
  const voiceAdmitted = perSecond(byKind['voice-admitted'], windowSec);
  const voiceDeferred = perSecond(byKind['voice-deferred'], windowSec);
  const voiceRejected = perSecond(byKind['voice-rejected'], windowSec);
  const asyncLate = perSecond(byKind['async-sample-late-start'], windowSec);
  const lateDropped = perSecond(byKind['late-grain-dropped'], windowSec);

  const pressureScore = Math.round(
    bufStarts * 0.42 +
      oscStarts * 0.34 +
      bodyExciter * 0.22 +
      voiceDeferred * 0.18 +
      asyncLate * 0.28 +
      lateDropped * 0.18,
  );
  const dominantSource = classifyDominantPressureSource({
    rootFollowMaterialGrainsPerSecond: rfMatGrains,
    rootFollowSampleGrainsPerSecond: rfSampleGrains,
    residentElasticGrainsPerSecond: resElasticGrains,
    scheduledToneOscillatorsPerSecond: schedOsc,
    particleSynthVoicesPerSecond: particleSynth,
    residentSynthVoicesPerSecond: residentSynth,
    room3BodyExciterVoicesPerSecond: bodyExciter,
    asyncSampleLateStartsPerSecond: asyncLate,
    lateGrainsDroppedPerSecond: lateDropped,
    voiceDeferredPerSecond: voiceDeferred,
    voiceRejectedPerSecond: voiceRejected,
  });

  return {
    windowMs,
    bucketMs: PRESSURE_BUCKET_MS,
    pressureScore,
    dominantSource,
    bufferSourcesStartedPerSecond: bufStarts,
    oscillatorsStartedPerSecond: oscStarts,
    gainNodesCreatedPerSecond: gainCreates,
    filterNodesCreatedPerSecond: filterCreates,
    voiceAdmittedPerSecond: voiceAdmitted,
    voiceDeferredPerSecond: voiceDeferred,
    voiceRejectedPerSecond: voiceRejected,
    asyncSampleLateStartsPerSecond: asyncLate,
    lateGrainsDroppedPerSecond: lateDropped,
    rootFollowMaterialGrainsPerSecond: rfMatGrains,
    rootFollowMaterialBufferSourcesStartedPerSecond: rfMatBufs,
    rootFollowMaterialGainNodesCreatedPerSecond: rfMatGains,
    rootFollowMaterialNodeOperationsPerSecond: rfMatNodeOps,
    rootFollowMaterialLateGrainsDroppedPerSecond: rfMatLate,
    rootFollowSampleGrainsPerSecond: rfSampleGrains,
    residentElasticGrainsPerSecond: resElasticGrains,
    particleSynthVoicesPerSecond: particleSynth,
    particleSampleVoicesPerSecond: particleSample,
    residentSynthVoicesPerSecond: residentSynth,
    residentSampleVoicesPerSecond: residentSample,
    room3BodyExciterVoicesPerSecond: bodyExciter,
    scheduledToneOscillatorsPerSecond: schedOsc,
    noiseAccentBuffersPerSecond: noiseAccent,
    bySource: includeMaps ? filterPositiveEntries(bySource) : {},
    byKind: includeMaps ? filterPositiveEntries(byKind) : {},
  };
}

export function calibrateAudioPressure(
  snapshot: AudioPressureSnapshot,
): AudioPressureCalibration {
  const rfGrain = Math.max(
    snapshot.rootFollowMaterialGrainsPerSecond / 520,
    snapshot.rootFollowSampleGrainsPerSecond / 420,
  );
  const resElastic = snapshot.residentElasticGrainsPerSecond / 360;
  const maxGrain = Math.max(rfGrain, resElastic);
  const osc =
    (snapshot.scheduledToneOscillatorsPerSecond +
      snapshot.noiseAccentBuffersPerSecond * 1.15) /
    125;
  const admission =
    (snapshot.voiceDeferredPerSecond * 0.7 + snapshot.voiceRejectedPerSecond * 0.9) / 125;
  const sampleLate = snapshot.asyncSampleLateStartsPerSecond / 18;
  const clamp01 = (v: number): number => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
  const nativeRaw =
    typeof globalThis !== 'undefined'
      ? (globalThis as { __xenNativeAudioPressure?: number }).__xenNativeAudioPressure
      : 0;
  const nativeAudioPressure = typeof globalThis !== 'undefined' ? clamp01(Number(nativeRaw)) : 0;

  return {
    pressureBias: clamp01(
      Math.max(
        osc + admission,
        maxGrain * 0.34 + (osc + admission) * 0.72,
        sampleLate * 0.7 + (osc + admission) * 0.4,
        nativeAudioPressure,
      ),
    ),
    dominantSource: snapshot.dominantSource,
    rootFollowGrainPressure: clamp01(rfGrain),
    residentElasticPressure: clamp01(resElastic),
    oscillatorPressure: clamp01(osc),
    admissionPressure: clamp01(admission),
    sampleLatePressure: clamp01(sampleLate),
    nativeAudioPressure,
  };
}

export function computeEffectivePressureBias(snapshot: AudioPressureSnapshot): number {
  const baseBias = calibrateAudioPressure(snapshot).pressureBias;
  const rfBufRate = Math.max(0, snapshot.rootFollowMaterialBufferSourcesStartedPerSecond || 0);
  const t = Math.max(0, Math.min(1, (rfBufRate - 420) / 140));
  const smoothstep = t * t * (3 - 2 * t);
  return Math.max(baseBias, smoothstep);
}

const liveBuckets: AudioPressureBucket[] = Array.from(
  { length: PRESSURE_LIVE_BUCKETS },
  () => createEmptyBucket(),
);
const historyBuckets: AudioPressureBucket[] = Array.from(
  { length: PRESSURE_HISTORY_BUCKETS },
  () => createEmptyBucket(),
);

let highWaterMarks: AudioPressureHighWaterMarks = createHighWaterMarks();
let adaptiveActionTotals: Record<AudioPressureAdaptiveAction, number> = createZeroActionCounts();

let pressureEpoch = 0;
let cachedBias750Epoch = -1;
let cachedBias750Bucket = Number.NaN;
let cachedBias750Value = 0;

function updateHighWaterMarks(snapshot: AudioPressureSnapshot): void {
  const now = getPressureNowMs();
  const prevPeak = highWaterMarks.peakPressureScore;
  highWaterMarks.peakPressureScore = Math.max(
    highWaterMarks.peakPressureScore,
    snapshot.pressureScore,
  );
  highWaterMarks.peakBufferSourcesStartedPerSecond = Math.max(
    highWaterMarks.peakBufferSourcesStartedPerSecond,
    snapshot.bufferSourcesStartedPerSecond,
  );
  highWaterMarks.peakOscillatorsStartedPerSecond = Math.max(
    highWaterMarks.peakOscillatorsStartedPerSecond,
    snapshot.oscillatorsStartedPerSecond,
  );
  highWaterMarks.peakRootFollowMaterialGrainsPerSecond = Math.max(
    highWaterMarks.peakRootFollowMaterialGrainsPerSecond,
    snapshot.rootFollowMaterialGrainsPerSecond,
  );
  highWaterMarks.peakRootFollowSampleGrainsPerSecond = Math.max(
    highWaterMarks.peakRootFollowSampleGrainsPerSecond,
    snapshot.rootFollowSampleGrainsPerSecond,
  );
  highWaterMarks.peakResidentElasticGrainsPerSecond = Math.max(
    highWaterMarks.peakResidentElasticGrainsPerSecond,
    snapshot.residentElasticGrainsPerSecond,
  );
  highWaterMarks.peakScheduledToneOscillatorsPerSecond = Math.max(
    highWaterMarks.peakScheduledToneOscillatorsPerSecond,
    snapshot.scheduledToneOscillatorsPerSecond,
  );
  highWaterMarks.peakVoiceDeferredPerSecond = Math.max(
    highWaterMarks.peakVoiceDeferredPerSecond,
    snapshot.voiceDeferredPerSecond,
  );
  highWaterMarks.peakVoiceRejectedPerSecond = Math.max(
    highWaterMarks.peakVoiceRejectedPerSecond,
    snapshot.voiceRejectedPerSecond,
  );
  highWaterMarks.peakAsyncSampleLateStartsPerSecond = Math.max(
    highWaterMarks.peakAsyncSampleLateStartsPerSecond,
    snapshot.asyncSampleLateStartsPerSecond,
  );
  highWaterMarks.peakLateGrainsDroppedPerSecond = Math.max(
    highWaterMarks.peakLateGrainsDroppedPerSecond,
    snapshot.lateGrainsDroppedPerSecond,
  );
  if (snapshot.pressureScore >= prevPeak) {
    highWaterMarks.peakDominantSource = snapshot.dominantSource;
  }
  highWaterMarks.updatedAtPerfMs = now;
}

function copyBucketInto(dest: AudioPressureBucket, src: AudioPressureBucket): void {
  dest.startMs = src.startMs;
  for (const key of AUDIO_PRESSURE_SOURCES) {
    dest.bySource[key] = src.bySource[key] ?? 0;
  }
  for (const key of AUDIO_PRESSURE_EVENT_KINDS) {
    dest.byKind[key] = src.byKind[key] ?? 0;
  }
  for (const key of ALL_ADAPTIVE_ACTION_KEYS) {
    dest.actions[key] = src.actions[key] ?? 0;
  }
  dest.rootFollowMaterialBufferSourcesStarted = src.rootFollowMaterialBufferSourcesStarted;
  dest.rootFollowMaterialGainNodesCreated = src.rootFollowMaterialGainNodesCreated;
  dest.rootFollowMaterialLateGrainsDropped = src.rootFollowMaterialLateGrainsDropped;
}

function archiveBucket(bucket: AudioPressureBucket): void {
  if (!Number.isFinite(bucket.startMs)) return;
  const idx = Math.floor(bucket.startMs / PRESSURE_BUCKET_MS) % PRESSURE_HISTORY_BUCKETS;
  copyBucketInto(historyBuckets[idx], bucket);
}

function resetBucket(bucket: AudioPressureBucket, nextStartMs: number): void {
  if (Number.isFinite(bucket.startMs)) {
    const snap = buildAudioPressureSnapshot(
      bucket.bySource,
      bucket.byKind,
      PRESSURE_BUCKET_MS,
      false,
      {
        bufferSourceStarts: bucket.rootFollowMaterialBufferSourcesStarted,
        gainNodeCreates: bucket.rootFollowMaterialGainNodesCreated,
        lateGrainsDropped: bucket.rootFollowMaterialLateGrainsDropped,
      },
    );
    updateHighWaterMarks(snap);
    if (Number.isFinite(nextStartMs)) archiveBucket(bucket);
  }
  bucket.startMs = nextStartMs;
  for (const key of AUDIO_PRESSURE_SOURCES) bucket.bySource[key] = 0;
  for (const key of AUDIO_PRESSURE_EVENT_KINDS) bucket.byKind[key] = 0;
  for (const key of ALL_ADAPTIVE_ACTION_KEYS) bucket.actions[key] = 0;
  bucket.rootFollowMaterialBufferSourcesStarted = 0;
  bucket.rootFollowMaterialGainNodesCreated = 0;
  bucket.rootFollowMaterialLateGrainsDropped = 0;
}

function getActiveBucket(nowMs: number): AudioPressureBucket {
  const bucketStart = floorBucketStart(nowMs);
  const idx = Math.floor(bucketStart / PRESSURE_BUCKET_MS) % PRESSURE_LIVE_BUCKETS;
  const bucket = liveBuckets[idx];
  if (bucket.startMs !== bucketStart) {
    resetBucket(bucket, bucketStart);
  }
  return bucket;
}

export function recordAudioPressureEvent(
  source: AudioPressureSource,
  kind: AudioPressureEventKind,
  count: number = 1,
): void {
  if (!Number.isFinite(count) || count <= 0) return;
  const clamped = Math.min(10000, Math.max(0, count));
  const bucket = getActiveBucket(getPressureNowMs());
  bucket.bySource[source] = (bucket.bySource[source] ?? 0) + clamped;
  bucket.byKind[kind] = (bucket.byKind[kind] ?? 0) + clamped;
  if (source === 'root-follow-material-grain') {
    if (kind === 'buffer-source-start') bucket.rootFollowMaterialBufferSourcesStarted += clamped;
    else if (kind === 'gain-node-create') bucket.rootFollowMaterialGainNodesCreated += clamped;
    else if (kind === 'late-grain-dropped') bucket.rootFollowMaterialLateGrainsDropped += clamped;
  }
  pressureEpoch += 1;
}

export function recordAudioPressureAdaptiveAction(
  action: AudioPressureAdaptiveAction,
  count: number = 1,
): void {
  if (!Number.isFinite(count) || count <= 0) return;
  const clamped = Math.min(10000, Math.max(0, count));
  const bucket = getActiveBucket(getPressureNowMs());
  bucket.actions[action] = (bucket.actions[action] ?? 0) + clamped;
  adaptiveActionTotals[action] = (adaptiveActionTotals[action] ?? 0) + clamped;
  pressureEpoch += 1;
}

export function readAudioPressureSnapshot(windowMs: number = 1000): AudioPressureSnapshot {
  const clampedWindow = Math.max(PRESSURE_BUCKET_MS, Math.min(6000, windowMs));
  const cutoff = getPressureNowMs() - clampedWindow;
  const bySource = createZeroSourceCounts();
  const byKind = createZeroKindCounts();
  let bufStarts = 0;
  let gainCreates = 0;
  let lateDropped = 0;

  for (const bucket of liveBuckets) {
    if (!Number.isFinite(bucket.startMs) || bucket.startMs < cutoff) continue;
    for (const key of AUDIO_PRESSURE_SOURCES) bySource[key] += bucket.bySource[key] ?? 0;
    for (const key of AUDIO_PRESSURE_EVENT_KINDS) byKind[key] += bucket.byKind[key] ?? 0;
    bufStarts += bucket.rootFollowMaterialBufferSourcesStarted;
    gainCreates += bucket.rootFollowMaterialGainNodesCreated;
    lateDropped += bucket.rootFollowMaterialLateGrainsDropped;
  }

  const snapshot = buildAudioPressureSnapshot(bySource, byKind, clampedWindow, true, {
    bufferSourceStarts: bufStarts,
    gainNodeCreates: gainCreates,
    lateGrainsDropped: lateDropped,
  });
  updateHighWaterMarks(snapshot);
  return snapshot;
}

export function readLivePressureBias750(): number {
  const bucket = floorBucketStart(getPressureNowMs());
  if (cachedBias750Epoch === pressureEpoch && cachedBias750Bucket === bucket) {
    return cachedBias750Value;
  }
  cachedBias750Epoch = pressureEpoch;
  cachedBias750Bucket = bucket;
  cachedBias750Value = calibrateAudioPressure(readAudioPressureSnapshot(750)).pressureBias;
  return cachedBias750Value;
}

export function readAudioPressureTimeline(
  windowMs: number = PRESSURE_TIMELINE_WINDOW_MS,
): AudioPressureTimeline {
  const clampedWindow = Math.max(
    PRESSURE_BUCKET_MS,
    Math.min(PRESSURE_TIMELINE_WINDOW_MS, windowMs),
  );
  const cutoff = getPressureNowMs() - clampedWindow;
  const merged = new Map<number, AudioPressureBucket>();
  for (const bucket of historyBuckets) {
    if (!Number.isFinite(bucket.startMs) || bucket.startMs < cutoff) continue;
    merged.set(bucket.startMs, bucket);
  }
  for (const bucket of liveBuckets) {
    if (!Number.isFinite(bucket.startMs) || bucket.startMs < cutoff) continue;
    merged.set(bucket.startMs, bucket);
  }
  const points: AudioPressureTimelinePoint[] = [...merged.values()]
    .sort((a, b) => a.startMs - b.startMs)
    .map((bucket) => ({
      startMs: bucket.startMs,
      ...buildAudioPressureSnapshot(bucket.bySource, bucket.byKind, PRESSURE_BUCKET_MS, true, {
        bufferSourceStarts: bucket.rootFollowMaterialBufferSourcesStarted,
        gainNodeCreates: bucket.rootFollowMaterialGainNodesCreated,
        lateGrainsDropped: bucket.rootFollowMaterialLateGrainsDropped,
      }),
      actions: filterPositiveEntries(bucket.actions),
    }));
  return {
    windowMs: clampedWindow,
    bucketMs: PRESSURE_BUCKET_MS,
    points,
  };
}

export function readAudioPressureHighWaterMarks(): AudioPressureHighWaterMarks {
  return { ...highWaterMarks };
}

export function readAudioPressureAdaptiveActions(): Record<AudioPressureAdaptiveAction, number> {
  return { ...adaptiveActionTotals };
}

export function clearAudioPressureBuckets(): void {
  for (const bucket of liveBuckets) resetBucket(bucket, Number.NEGATIVE_INFINITY);
  for (const bucket of historyBuckets) resetBucket(bucket, Number.NEGATIVE_INFINITY);
  pressureEpoch += 1;
}

export function resetAudioPressurePeaks(): void {
  clearAudioPressureBuckets();
  highWaterMarks = createHighWaterMarks();
  adaptiveActionTotals = createZeroActionCounts();
}

export function buildAudioPressureWitness(): AudioPressureWitness {
  const snapshot750ms = readAudioPressureSnapshot(750);
  const snapshot2000ms = readAudioPressureSnapshot(2000);
  const snapshot6000ms = readAudioPressureSnapshot(6000);
  const calibration = calibrateAudioPressure(snapshot750ms);
  const notes: string[] = [];

  if (snapshot750ms.dominantSource === 'quiet') {
    notes.push('quiet: no relevant pressure recorded in the current witness window');
  }
  if (snapshot750ms.dominantSource === 'mixed') {
    notes.push('mixed: more than one pressure family is close to the current peak');
  }
  if (
    adaptiveActionTotals['flush-reduced-to-4'] +
      adaptiveActionTotals['flush-reduced-to-5'] ===
    0
  ) {
    notes.push('adaptive-admission: no flush reduction has been observed since the last reset');
  }
  if (snapshot750ms.asyncSampleLateStartsPerSecond > 0) {
    notes.push('sample-loading: late sample starts were observed');
  }
  if (
    snapshot750ms.lateGrainsDroppedPerSecond > 0 ||
    adaptiveActionTotals['root-follow-late-slice-resync'] > 0
  ) {
    notes.push('root-follow: late granular scheduling was observed and guarded');
  }

  return {
    snapshot750ms,
    snapshot2000ms,
    snapshot6000ms,
    highWaterMarks: readAudioPressureHighWaterMarks(),
    adaptiveActions: readAudioPressureAdaptiveActions(),
    couplingTimeline60000ms: readAudioPressureTimeline(PRESSURE_TIMELINE_WINDOW_MS),
    calibration,
    notes,
  };
}

export function installAudioPressureWindowHooks(): void {
  if (typeof window === 'undefined') return;
  const host = window as unknown as {
    __xensonarAudioPressureWitness?: () => AudioPressureWitness;
    __xensonarResetAudioPressurePeaks?: () => void;
  };
  host.__xensonarAudioPressureWitness = buildAudioPressureWitness;
  host.__xensonarResetAudioPressurePeaks = resetAudioPressurePeaks;
}
