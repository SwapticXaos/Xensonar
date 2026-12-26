/* TS-MOD-43: Particle tone planning, voice-pool admission/telemetry, FX snapshot cache,
 *            sample pitch anchoring, async ownership fence & elastic grain math.
 *
 * Historical donors (origin/reference/ts-400.2):
 *   - src/features/xensonar/audio/waveStarterDriveCurveCache.ts
 *   - src/features/xensonar/audio/particleRuntimeRequestAssemblyBoundary.ts
 *   - src/features/xensonar/audio/particleVoicePoolLiveReport.ts
 *   - src/features/xensonar/audio/particleAdmissionBoundary.ts
 *   - src/features/xensonar/audio/particleSynthTonePlan.ts
 *   - src/features/xensonar/audio/particleTonePlanningRequestBoundary.ts
 *   - src/features/xensonar/audio/particleToneRuntimeCallbackBoundary.ts
 *   - src/features/xensonar/audio/particleFxRouting.ts
 *   - src/features/soundLibrary/particleSampleAnchor.ts
 *   - src/features/xensonar/audio/particlePlaybackDispatch.ts
 * Production carrier: src/audio/entrophon/02b_particle_fx_and_async_samples.js
 *   (preserves pure-sample tone plan short-circuit, held-tone stretching, P3C WeakMap FX
 *    snapshot cache, Ω1-C/Ω1-D async sample ownership fences & live-profile elastic curves).
 * Zone: HOT-safe pure runtime module (no DOM, no global window.* writes). */

import { clampNum, clampNumLo } from '../core/numeric';
import type { ParticleSound } from './particleSound';

/* ============================================================================
 * 1. Bounded Ring-Eviction Curve Cache (legacy `ML`)
 * ========================================================================== */

export class CurveRingCache<T> {
  readonly capacity: number;
  readonly build: (key: number) => T;
  private readonly entries = new Map<number, T>();
  private readonly keys: Float64Array;
  private cursor = 0;

  constructor(capacity: number, build: (key: number) => T) {
    this.capacity = capacity;
    this.build = build;
    if (!Number.isSafeInteger(capacity) || capacity < 1) {
      throw new RangeError('Invalid curve cache capacity');
    }
    this.keys = new Float64Array(capacity);
  }

  get(key: number): T {
    if (!Number.isFinite(key) || Object.is(key, -0)) {
      return this.build(key);
    }
    const existing = this.entries.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const built = this.build(key);
    if (this.entries.size === this.capacity) {
      this.entries.delete(this.keys[this.cursor]);
    }
    this.keys[this.cursor] = key;
    this.cursor = (this.cursor + 1) % this.capacity;
    this.entries.set(key, built);
    return built;
  }

  get size(): number {
    return this.entries.size;
  }
}

/* ============================================================================
 * 2. Particle Voice-Pool Live Telemetry (legacy `Ft`, `Tf`, `lp`, `fwe`, `gwe`, `sk`, `bwe`)
 * ========================================================================== */

export const PARTICLE_VOICE_POOL_LIVE_REPORT_KEY = '__XENSONAR_PARTICLE_VOICE_POOL_LIVE_REPORT__';
export const PARTICLE_STRONG_IMPACT_VOLUME_THRESHOLD = 0.16;
export const PARTICLE_STRONG_IMPACT_VOICE_BUDGET = 4;
export const PARTICLE_THINNING_SCALE_THRESHOLD = 0.992;
export const PARTICLE_VOICE_POOL_REPORT_DEBOUNCE_MS = 300;

export type ParticleSourceKind = 'particle' | 'resident' | 'preview' | string;
export type ParticleDispatchKind = 'sample' | 'synth';
export type ParticleAdmissionAction = 'voice-admitted' | 'voice-rejected' | string;

export interface ParticleVoicePoolLiveCounters {
  intentTotal: number;
  particleIntentTotal: number;
  residentIntentTotal: number;
  previewIntentTotal: number;
  admittedTotal: number;
  rejectedTotal: number;
  thinnedTotal: number;
  deferredTotal: number;
  overflowDeferredTotal: number;
  dispatchedTotal: number;
  synthDispatchTotal: number;
  sampleDispatchTotal: number;
  bodyExciterTriggerTotal: number;
  strongImpactTotal: number;
}

export interface ParticleVoicePoolLiveState {
  counters: ParticleVoicePoolLiveCounters;
  lastSourceKind: ParticleSourceKind | null;
  lastPressureSource: string | null;
  lastAudioPressureAction: ParticleAdmissionAction | null;
  lastRequestedVolume: number | null;
  lastAdmittedVolume: number | null;
  lastVolumeScale: number | null;
  lastFreq: number | null;
  lastBodyVoiceBudget: number | null;
  lastTransientIntensity: number | null;
  lastDispatchKind: ParticleDispatchKind | null;
  lastSampleProfileMode: string | null;
  lastIntentAtMs: number | null;
  lastAdmissionAtMs: number | null;
  lastRejectAtMs: number | null;
  lastThinAtMs: number | null;
  lastDeferredAtMs: number | null;
  lastDispatchAtMs: number | null;
  lastStrongImpactAtMs: number | null;
}

export type ParticleVoicePoolLiveDecision =
  | 'no-particle-intents-observed'
  | 'strong-impact-preserved'
  | 'drop-protected'
  | 'thinning-observed'
  | 'dispatch-observed'
  | 'admission-observed';

export interface ParticleVoicePoolLiveReport {
  version: 1;
  reportKind: 'xensonar-particle-voice-pool-live-report';
  generatedAtIso: string;
  decision: ParticleVoicePoolLiveDecision;
  counters: ParticleVoicePoolLiveCounters;
  lastSourceKind: ParticleSourceKind | null;
  lastPressureSource: string | null;
  lastAudioPressureAction: ParticleAdmissionAction | null;
  lastRequestedVolume: number | null;
  lastAdmittedVolume: number | null;
  lastVolumeScale: number | null;
  lastFreq: number | null;
  lastBodyVoiceBudget: number | null;
  lastTransientIntensity: number | null;
  lastDispatchKind: ParticleDispatchKind | null;
  lastSampleProfileMode: string | null;
  lastIntentAgeMs: number | null;
  lastAdmissionAgeMs: number | null;
  lastRejectAgeMs: number | null;
  lastThinAgeMs: number | null;
  lastDeferredAgeMs: number | null;
  lastDispatchAgeMs: number | null;
  lastStrongImpactAgeMs: number | null;
  blockers: string[];
  note: string;
}

export function createParticleVoicePoolLiveState(): ParticleVoicePoolLiveState {
  return {
    counters: {
      intentTotal: 0,
      particleIntentTotal: 0,
      residentIntentTotal: 0,
      previewIntentTotal: 0,
      admittedTotal: 0,
      rejectedTotal: 0,
      thinnedTotal: 0,
      deferredTotal: 0,
      overflowDeferredTotal: 0,
      dispatchedTotal: 0,
      synthDispatchTotal: 0,
      sampleDispatchTotal: 0,
      bodyExciterTriggerTotal: 0,
      strongImpactTotal: 0,
    },
    lastSourceKind: null,
    lastPressureSource: null,
    lastAudioPressureAction: null,
    lastRequestedVolume: null,
    lastAdmittedVolume: null,
    lastVolumeScale: null,
    lastFreq: null,
    lastBodyVoiceBudget: null,
    lastTransientIntensity: null,
    lastDispatchKind: null,
    lastSampleProfileMode: null,
    lastIntentAtMs: null,
    lastAdmissionAtMs: null,
    lastRejectAtMs: null,
    lastThinAtMs: null,
    lastDeferredAtMs: null,
    lastDispatchAtMs: null,
    lastStrongImpactAtMs: null,
  };
}

/** Legacy `Tf` */
export function roundTelemetryMetric(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? Number(value.toFixed(4)) : null;
}

/** Legacy `lp` */
export function computeTelemetryAgeMs(nowMs: number, eventAtMs: number | null): number | null {
  return eventAtMs === null ? null : Math.max(0, Math.round(nowMs - eventAtMs));
}

/** Legacy `fwe` pure report assembly */
export function buildParticleVoicePoolLiveReport(
  state: ParticleVoicePoolLiveState,
  nowMs: number,
  generatedAtIso: string = new Date().toISOString()
): ParticleVoicePoolLiveReport {
  const blockers: string[] = [];
  if (state.counters.intentTotal <= 0) {
    blockers.push('no-particle-intents-observed');
  }
  if (state.counters.rejectedTotal > 0 && state.counters.dispatchedTotal <= 0) {
    blockers.push('particle-drops-without-dispatch');
  }

  let decision: ParticleVoicePoolLiveDecision = 'no-particle-intents-observed';
  if (state.counters.strongImpactTotal > 0) {
    decision = 'strong-impact-preserved';
  } else if (state.counters.rejectedTotal > 0) {
    decision = 'drop-protected';
  } else if (state.counters.thinnedTotal > 0) {
    decision = 'thinning-observed';
  } else if (state.counters.dispatchedTotal > 0) {
    decision = 'dispatch-observed';
  } else if (state.counters.admittedTotal > 0) {
    decision = 'admission-observed';
  }

  return {
    version: 1,
    reportKind: 'xensonar-particle-voice-pool-live-report',
    generatedAtIso,
    decision,
    counters: { ...state.counters },
    lastSourceKind: state.lastSourceKind,
    lastPressureSource: state.lastPressureSource,
    lastAudioPressureAction: state.lastAudioPressureAction,
    lastRequestedVolume: roundTelemetryMetric(state.lastRequestedVolume),
    lastAdmittedVolume: roundTelemetryMetric(state.lastAdmittedVolume),
    lastVolumeScale: roundTelemetryMetric(state.lastVolumeScale),
    lastFreq: roundTelemetryMetric(state.lastFreq),
    lastBodyVoiceBudget: roundTelemetryMetric(state.lastBodyVoiceBudget),
    lastTransientIntensity: roundTelemetryMetric(state.lastTransientIntensity),
    lastDispatchKind: state.lastDispatchKind,
    lastSampleProfileMode: state.lastSampleProfileMode,
    lastIntentAgeMs: computeTelemetryAgeMs(nowMs, state.lastIntentAtMs),
    lastAdmissionAgeMs: computeTelemetryAgeMs(nowMs, state.lastAdmissionAtMs),
    lastRejectAgeMs: computeTelemetryAgeMs(nowMs, state.lastRejectAtMs),
    lastThinAgeMs: computeTelemetryAgeMs(nowMs, state.lastThinAtMs),
    lastDeferredAgeMs: computeTelemetryAgeMs(nowMs, state.lastDeferredAtMs),
    lastDispatchAgeMs: computeTelemetryAgeMs(nowMs, state.lastDispatchAtMs),
    lastStrongImpactAgeMs: computeTelemetryAgeMs(nowMs, state.lastStrongImpactAtMs),
    blockers,
    note: 'Particle voice-pool live report: observes intent, admission, drop/thin, overflow defer, and strong body/impact events without activating a particle Worklet.',
  };
}

export interface ParticleIntentRecord {
  sourceKind: ParticleSourceKind;
  requestedVolume: number;
  freq?: number;
}

/** Legacy `gwe` state update */
export function recordParticleVoicePoolIntent(
  state: ParticleVoicePoolLiveState,
  event: ParticleIntentRecord,
  nowMs: number
): void {
  state.counters.intentTotal += 1;
  if (event.sourceKind === 'resident') {
    state.counters.residentIntentTotal += 1;
  } else if (event.sourceKind === 'preview') {
    state.counters.previewIntentTotal += 1;
  } else {
    state.counters.particleIntentTotal += 1;
  }
  state.lastSourceKind = event.sourceKind;
  state.lastRequestedVolume = event.requestedVolume;
  state.lastFreq =
    typeof event.freq === 'number' && Number.isFinite(event.freq) ? event.freq : state.lastFreq;
  state.lastIntentAtMs = nowMs;
}

export interface ParticleAdmissionRecord {
  sourceKind: ParticleSourceKind;
  pressureSource: string;
  action: ParticleAdmissionAction;
  requestedVolume: number;
  admittedVolume: number;
}

/** Legacy `sk` state update */
export function recordParticleVoicePoolAdmission(
  state: ParticleVoicePoolLiveState,
  event: ParticleAdmissionRecord,
  nowMs: number
): void {
  state.lastSourceKind = event.sourceKind;
  state.lastPressureSource = event.pressureSource;
  state.lastAudioPressureAction = event.action;
  state.lastRequestedVolume = event.requestedVolume;
  state.lastAdmittedVolume = event.admittedVolume;
  const volumeScale = event.requestedVolume > 0 ? event.admittedVolume / event.requestedVolume : 0;
  state.lastVolumeScale = volumeScale;
  if (event.action === 'voice-rejected') {
    state.counters.rejectedTotal += 1;
    state.lastRejectAtMs = nowMs;
  } else {
    state.counters.admittedTotal += 1;
    state.lastAdmissionAtMs = nowMs;
    if (volumeScale < PARTICLE_THINNING_SCALE_THRESHOLD) {
      state.counters.thinnedTotal += 1;
      state.lastThinAtMs = nowMs;
    }
  }
}

export interface ParticleDispatchRecord {
  sourceKind: ParticleSourceKind;
  dispatchKind: ParticleDispatchKind;
  volume: number;
  freq: number;
  bodyVoiceBudget: number;
  transientIntensity: number;
  sampleProfileMode?: string | null;
}

/** Legacy `bwe` state update */
export function recordParticleVoicePoolDispatch(
  state: ParticleVoicePoolLiveState,
  event: ParticleDispatchRecord,
  nowMs: number
): void {
  state.counters.dispatchedTotal += 1;
  if (event.dispatchKind === 'sample') {
    state.counters.sampleDispatchTotal += 1;
  } else {
    state.counters.synthDispatchTotal += 1;
  }
  state.counters.bodyExciterTriggerTotal += 1;
  state.lastSourceKind = event.sourceKind;
  state.lastDispatchKind = event.dispatchKind;
  state.lastRequestedVolume = event.volume;
  state.lastAdmittedVolume = event.volume;
  state.lastFreq = event.freq;
  state.lastBodyVoiceBudget = event.bodyVoiceBudget;
  state.lastTransientIntensity = event.transientIntensity;
  state.lastSampleProfileMode = event.sampleProfileMode ?? null;
  state.lastDispatchAtMs = nowMs;
  if (
    event.bodyVoiceBudget >= PARTICLE_STRONG_IMPACT_VOICE_BUDGET ||
    event.volume >= PARTICLE_STRONG_IMPACT_VOLUME_THRESHOLD
  ) {
    state.counters.strongImpactTotal += 1;
    state.lastStrongImpactAtMs = nowMs;
  }
}

/* ============================================================================
 * 3. Particle Admission & Runtime Request Assembly (legacy `iwe`, `swe`, `lwe`, `cwe`, `ywe`, `Swe`, `vwe`)
 * ========================================================================== */

export const DEFAULT_PARTICLE_SAMPLE_PROFILE_MODE = 'current_db_v2';
export const PARTICLE_ADMISSION_MIN_VOLUME = 5e-4;

export interface ParticleTransientPlanLike {
  bodyScale: number;
  intensity?: number;
  [key: string]: unknown;
}

export interface ParticleBodyExciterProfileLike {
  voices: readonly unknown[];
  noiseGain: number;
  [key: string]: unknown;
}

/** Legacy `swe` */
export function resolveParticleBodyVoiceBudget(plan: Pick<ParticleTransientPlanLike, 'bodyScale'>): number {
  return plan.bodyScale >= 0.84 ? 4 : plan.bodyScale >= 0.56 ? 2 : 1;
}

/** Legacy `lwe` */
export function resolveParticleTransientIntensity(
  volume: number,
  brightness: number,
  attackHardness: number
): number {
  return volume * (0.84 + brightness * 0.26 + attackHardness * 0.14);
}

/** Legacy `Swe` */
export function resolveParticleAdmissionPressureSource(
  sourceKind: ParticleSourceKind
): 'resident-synth-tone' | 'particle-synth-tone' {
  return sourceKind === 'resident' ? 'resident-synth-tone' : 'particle-synth-tone';
}

export interface ParticleAdmissionResult {
  allowed: boolean;
  volume: number;
  source: 'resident-synth-tone' | 'particle-synth-tone';
}

export interface ParticleAdmissionGuardResult {
  allowed: boolean;
  volumeScale: number;
}

/** Legacy `vwe` */
export function resolveParticleAdmissionRequest<TGuardState>(
  runtime: {
    guardState: TGuardState;
    recordAudioPressureCount: (source: string, action: string, count: number) => void;
  },
  request: {
    nowSec: number;
    sourceKind: ParticleSourceKind;
    volume: number;
    traceId?: unknown;
  },
  deps: {
    getVoiceAdmission: (
      guardState: TGuardState,
      nowSec: number,
      sourceKind: ParticleSourceKind,
      volume: number,
      traceId?: unknown
    ) => ParticleAdmissionGuardResult;
    recordAdmission: (record: ParticleAdmissionRecord) => void;
  }
): ParticleAdmissionResult {
  const source = resolveParticleAdmissionPressureSource(request.sourceKind);
  const admission = deps.getVoiceAdmission(
    runtime.guardState,
    request.nowSec,
    request.sourceKind,
    request.volume,
    request.traceId
  );

  if (!admission.allowed) {
    runtime.recordAudioPressureCount(source, 'voice-rejected', 1);
    deps.recordAdmission({
      sourceKind: request.sourceKind,
      pressureSource: source,
      action: 'voice-rejected',
      requestedVolume: request.volume,
      admittedVolume: 0,
    });
    return { allowed: false, volume: 0, source };
  }

  const scaledVolume = request.volume * admission.volumeScale;
  if (scaledVolume <= PARTICLE_ADMISSION_MIN_VOLUME) {
    runtime.recordAudioPressureCount(source, 'voice-rejected', 1);
    deps.recordAdmission({
      sourceKind: request.sourceKind,
      pressureSource: source,
      action: 'voice-rejected',
      requestedVolume: request.volume,
      admittedVolume: 0,
    });
    return { allowed: false, volume: 0, source };
  }

  runtime.recordAudioPressureCount(source, 'voice-admitted', 1);
  deps.recordAdmission({
    sourceKind: request.sourceKind,
    pressureSource: source,
    action: 'voice-admitted',
    requestedVolume: request.volume,
    admittedVolume: scaledVolume,
  });
  return { allowed: true, volume: scaledVolume, source };
}

/* ============================================================================
 * 4. Particle Synth Tone Plan Engine (legacy `zt`, `Awe`, `__f35655StretchParticleTonePlan`,
 *    `__xenPureSampleTonePlan`, `xwe`, `cwe`, `Mwe`, `wwe`, `Hwe`, `Vwe`)
 * ========================================================================== */

export type ParticleOscillatorWave = 'sine' | 'triangle' | 'square' | 'sawtooth';

export interface ParticleTonePlanAxes {
  brightness: number;
  attackHardness: number;
}

export interface ParticleScheduledToneSpec {
  freq: number;
  offset: number;
  dur: number;
  type: ParticleOscillatorWave;
  volume: number;
  q: number;
  cutoff: number;
  prominence: number;
}

export interface ParticleSynthTonePlan {
  sitarBias: number;
  psyBias: number;
  introTones: readonly ParticleScheduledToneSpec[];
  mainTones: readonly ParticleScheduledToneSpec[];
  noiseAccentVolumeScale: number | null;
}

/** Legacy `zt` */
export function createScheduledToneSpec(
  freq: number,
  offset: number,
  dur: number,
  type: ParticleOscillatorWave,
  volume: number,
  q: number,
  cutoff: number,
  prominence: number
): ParticleScheduledToneSpec {
  return { freq, offset, dur, type, volume, q, cutoff, prominence };
}

/** Legacy `__xenPureSampleTonePlan` */
export const PURE_SAMPLE_TONE_PLAN: Readonly<ParticleSynthTonePlan> = Object.freeze({
  sitarBias: 0,
  psyBias: 0,
  introTones: Object.freeze([]),
  mainTones: Object.freeze([]),
  noiseAccentVolumeScale: null,
});

/** Legacy `__f35655StretchParticleTonePlan` */
export function stretchParticleTonePlan(
  plan: ParticleSynthTonePlan,
  held: boolean
): ParticleSynthTonePlan {
  if (!held || !plan?.mainTones?.length) {
    return plan;
  }
  return {
    ...plan,
    mainTones: plan.mainTones.map((tone) => ({
      ...tone,
      dur: Math.min(4.6, tone.dur * 6),
    })),
  };
}

export interface ResolveParticleSynthTonePlanArgs {
  preset: string;
  freq: number;
  offset: number;
  volume: number;
  axes: ParticleTonePlanAxes;
  sampleRoute: boolean;
  random?: () => number;
}

/** Legacy `Awe`: clean declarative switch replacing the 630-line nested ternary chain. */
export function resolveParticleSynthTonePlan({
  preset,
  freq,
  offset,
  volume,
  axes,
  sampleRoute,
  random = Math.random,
}: ResolveParticleSynthTonePlanArgs): ParticleSynthTonePlan {
  const rawBrightness = axes.brightness;
  const rawHardness = axes.attackHardness;
  const sitarBias = clampNum(rawBrightness, 0, 1);
  const psyBias = clampNum(rawHardness, 0, 1);

  const baseCutoff = 700 + sitarBias * 4200 + psyBias * 900;
  const baseQ = 1.2 + sitarBias * 2.8 + psyBias * 4.8;
  const softGainScale = 0.88 + sitarBias * 0.2 + (1 - psyBias) * 0.08;
  const punchGainScale = 0.9 + psyBias * 0.28 + sitarBias * 0.06;

  const sitarWave: ParticleOscillatorWave = sitarBias > 0.62 ? 'sawtooth' : 'square';
  const sitarFreq = freq * (1.85 + sitarBias * 1.35 + psyBias * 0.18);
  const sitarDur = 0.045 + sitarBias * 0.11 - psyBias * 0.015;
  const sitarCutoff = clampNum(1700 + sitarBias * 1500 + psyBias * 260, 900, 5200);

  const psyWave: ParticleOscillatorWave = psyBias > 0.7 ? 'square' : 'triangle';
  const psyFreq = freq * (3.6 + psyBias * 3.2 + sitarBias * 0.32);
  const psyDur = 0.018 + psyBias * 0.04;
  const psyCutoff = clampNum(3600 + psyBias * 3000 + sitarBias * 600, 2200, 9000);

  const introTones: ParticleScheduledToneSpec[] = [];
  let noiseAccentVolumeScale: number | null = null;

  if (sampleRoute) {
    if (sitarBias > 0.08) {
      introTones.push(
        createScheduledToneSpec(
          sitarFreq,
          offset + 0.002,
          Math.max(0.025, sitarDur),
          sitarWave,
          volume * (0.04 + sitarBias * 0.1),
          2.2 + sitarBias * 3.2,
          sitarCutoff,
          0.12
        )
      );
    }
    if (psyBias > 0.1) {
      introTones.push(
        createScheduledToneSpec(
          psyFreq,
          offset,
          psyDur,
          psyWave,
          volume * (0.03 + psyBias * 0.08),
          1.1 + psyBias * 1.8,
          psyCutoff,
          0.1
        )
      );
      noiseAccentVolumeScale = 0.72;
    }
    return { sitarBias, psyBias, introTones, mainTones: [], noiseAccentVolumeScale };
  }

  if (sitarBias > 0.08) {
    introTones.push(
      createScheduledToneSpec(
        sitarFreq,
        offset + 0.002,
        Math.max(0.025, sitarDur),
        sitarWave,
        volume * (0.08 + sitarBias * 0.18),
        2.4 + sitarBias * 4.4,
        sitarCutoff,
        0.18
      )
    );
  }
  if (psyBias > 0.1) {
    introTones.push(
      createScheduledToneSpec(
        psyFreq,
        offset,
        psyDur,
        psyWave,
        volume * (0.04 + psyBias * 0.12),
        1.1 + psyBias * 2.1,
        psyCutoff,
        0.12
      )
    );
    noiseAccentVolumeScale = 1;
  }

  const mainTones: ParticleScheduledToneSpec[] = [];
  switch (preset) {
    case 'glass_ping':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.3 + sitarBias * 0.26 - psyBias * 0.1 + random() * 0.12,
          sitarBias > 0.52 ? 'square' : 'triangle',
          volume * softGainScale,
          1.8 + sitarBias * 1.6 + psyBias * 2.2,
          baseCutoff + 900,
          1
        ),
        createScheduledToneSpec(
          freq * (2 + sitarBias * 0.44 + psyBias * 0.08),
          offset + 0.018,
          0.14 + sitarBias * 0.18 - psyBias * 0.03,
          sitarBias > 0.62 ? 'sawtooth' : 'sine',
          volume * (0.16 + sitarBias * 0.24 + psyBias * 0.08),
          1.3 + sitarBias * 1.6 + psyBias * 1.1,
          baseCutoff + 1900,
          0.44
        )
      );
      break;

    case 'marimba':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.18 + rawBrightness * 0.08 - rawHardness * 0.05 + random() * 0.08,
          'sine',
          volume * (0.88 + rawBrightness * 0.2 + rawHardness * 0.16),
          1.1 + rawHardness * 2.4,
          900 + rawBrightness * 2600,
          1
        ),
        createScheduledToneSpec(
          freq * (3.2 + rawBrightness * 1.2),
          offset,
          0.06 + rawBrightness * 0.05 - rawHardness * 0.02,
          'triangle',
          volume * (0.14 + rawBrightness * 0.22 + rawHardness * 0.06),
          1 + rawHardness * 0.8,
          baseCutoff + 1500,
          0.28
        )
      );
      break;

    case 'soft_pluck':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.42 + sitarBias * 0.24 - psyBias * 0.12 + random() * 0.1,
          sitarBias > 0.46 ? 'square' : 'triangle',
          volume * (0.66 + sitarBias * 0.2 + psyBias * 0.1),
          2.1 + sitarBias * 1.8 + psyBias * 2.6,
          620 + sitarBias * 2600 + psyBias * 600,
          1
        )
      );
      break;

    case 'fm_bell':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.62 + rawBrightness * 0.34 - rawHardness * 0.12,
          'sine',
          volume * softGainScale,
          1.2 + rawHardness * 2.2,
          1400 + rawBrightness * 2000,
          1
        ),
        createScheduledToneSpec(
          freq * (1.38 + rawBrightness * 0.16),
          offset,
          0.34 + rawBrightness * 0.18 - rawHardness * 0.06,
          'triangle',
          volume * (0.26 + rawBrightness * 0.18 + rawHardness * 0.14),
          1.1 + rawHardness * 1.1,
          1800 + rawBrightness * 2100,
          0.48
        ),
        createScheduledToneSpec(
          freq * (2.25 + rawBrightness * 0.75),
          offset,
          0.14 + rawBrightness * 0.14 - rawHardness * 0.04,
          'triangle',
          volume * (0.1 + rawBrightness * 0.1 + rawHardness * 0.06),
          1,
          baseCutoff + 1800,
          0.22
        )
      );
      break;

    case 'pizzicato':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.1 + sitarBias * 0.06 - psyBias * 0.03,
          sitarBias > 0.44 ? 'square' : 'triangle',
          volume * punchGainScale,
          baseQ + sitarBias * 1.8,
          1500 + sitarBias * 1800 + psyBias * 800,
          1
        ),
        createScheduledToneSpec(
          freq * (1.02 + sitarBias * 0.12),
          offset + 0.008,
          0.055 + sitarBias * 0.05 - psyBias * 0.015,
          sitarBias > 0.72 ? 'sawtooth' : 'triangle',
          volume * (0.12 + sitarBias * 0.18 + psyBias * 0.1),
          1.8 + sitarBias * 2.6 + psyBias * 1.8,
          1200 + sitarBias * 1600 + psyBias * 500,
          0.36
        )
      );
      break;

    case 'steel_pan':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.38 + rawBrightness * 0.24 - rawHardness * 0.08,
          'sine',
          volume * (0.74 + rawBrightness * 0.24 + rawHardness * 0.12),
          1.1 + rawHardness * 2.4,
          1100 + rawBrightness * 2200,
          1
        ),
        createScheduledToneSpec(
          freq * (1.1 + rawBrightness * 0.16),
          offset + 0.02,
          0.24 + rawBrightness * 0.16 - rawHardness * 0.04,
          'sine',
          volume * (0.2 + rawBrightness * 0.18 + rawHardness * 0.08),
          1,
          1600 + rawBrightness * 2100,
          0.52
        ),
        createScheduledToneSpec(
          freq * (2.05 + rawBrightness * 0.85),
          offset + 0.05,
          0.12 + rawBrightness * 0.14 - rawHardness * 0.03,
          'triangle',
          volume * (0.08 + rawBrightness * 0.12 + rawHardness * 0.06),
          1,
          baseCutoff + 1650,
          0.24
        )
      );
      break;

    case 'crystal_bowl':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          1.1 + rawBrightness * 0.7 - rawHardness * 0.12,
          'sine',
          volume * (0.84 + rawBrightness * 0.18),
          1 + rawHardness * 0.9,
          700 + rawBrightness * 1100,
          1
        ),
        createScheduledToneSpec(
          freq + (1.1 + rawBrightness * 2.2),
          offset + 0.08,
          0.95 + rawBrightness * 0.66 - rawHardness * 0.08,
          'sine',
          volume * (0.26 + rawBrightness * 0.18 + rawHardness * 0.08),
          1,
          840 + rawBrightness * 1150,
          0.42
        )
      );
      break;

    case 'velvet_bloom':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.92 + rawBrightness * 0.62 - rawHardness * 0.16,
          'triangle',
          volume * (0.7 + rawBrightness * 0.16 + (1 - rawHardness) * 0.1),
          1 + rawHardness * 1.4,
          800 + rawBrightness * 1650,
          1
        ),
        createScheduledToneSpec(
          freq * (1.45 + rawBrightness * 0.14),
          offset + 0.05,
          0.72 + rawBrightness * 0.42 - rawHardness * 0.12,
          'sine',
          volume * (0.2 + rawBrightness * 0.14 + (1 - rawHardness) * 0.06),
          1,
          1120 + rawBrightness * 1700,
          0.48
        ),
        createScheduledToneSpec(
          freq * (2 + rawBrightness * 0.28),
          offset + 0.1,
          0.42 + rawBrightness * 0.3 - rawHardness * 0.08,
          'sine',
          volume * (0.1 + rawBrightness * 0.09),
          1,
          1520 + rawBrightness * 1500,
          0.22
        )
      );
      break;

    case 'shimmer_pad':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          1.28 + rawBrightness * 0.92 - rawHardness * 0.16,
          'sine',
          volume * (0.66 + rawBrightness * 0.2 + (1 - rawHardness) * 0.08),
          1 + rawHardness * 0.9,
          720 + rawBrightness * 1450,
          1
        ),
        createScheduledToneSpec(
          freq * (2.01 + rawBrightness * 0.16),
          offset + 0.06,
          0.92 + rawBrightness * 0.68 - rawHardness * 0.1,
          'triangle',
          volume * (0.18 + rawBrightness * 0.16),
          1,
          1040 + rawBrightness * 1900,
          0.38
        ),
        createScheduledToneSpec(
          freq * (3.02 + rawBrightness * 0.24),
          offset + 0.12,
          0.62 + rawBrightness * 0.5 - rawHardness * 0.08,
          'sine',
          volume * (0.1 + rawBrightness * 0.08),
          1,
          1450 + rawBrightness * 2050,
          0.18
        )
      );
      break;

    case 'dust_chime':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.12 + rawBrightness * 0.1 - rawHardness * 0.04,
          'sine',
          volume * (0.46 + rawBrightness * 0.22 + rawHardness * 0.1),
          3 + rawHardness * 2.6,
          2400 + rawBrightness * 2800,
          1
        ),
        createScheduledToneSpec(
          freq * (2.62 + rawBrightness * 0.38),
          offset + 0.008,
          0.08 + rawBrightness * 0.07 - rawHardness * 0.02,
          'triangle',
          volume * (0.08 + rawBrightness * 0.12 + rawHardness * 0.06),
          2 + rawHardness * 0.8,
          4100 + rawBrightness * 2200,
          0.26
        ),
        createScheduledToneSpec(
          freq * (3.92 + rawBrightness * 0.48),
          offset + 0.016,
          0.06 + rawBrightness * 0.05 - rawHardness * 0.02,
          'sine',
          volume * (0.04 + rawBrightness * 0.08),
          1.6,
          5200,
          0.14
        )
      );
      break;

    case 'rubber_click':
      mainTones.push(
        createScheduledToneSpec(
          freq * (0.84 + rawBrightness * 0.1),
          offset,
          0.07 + rawBrightness * 0.02 - rawHardness * 0.025,
          'triangle',
          volume * (0.74 + rawHardness * 0.14),
          1.1 + rawHardness * 1.6,
          820 + rawBrightness * 1040,
          1
        ),
        createScheduledToneSpec(
          freq * 0.52,
          offset + 0.004,
          0.04 + rawBrightness * 0.02 - rawHardness * 0.015,
          'sine',
          volume * (0.12 + rawBrightness * 0.1),
          1,
          500 + rawBrightness * 460,
          0.24
        )
      );
      break;

    case 'reed_pop':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.11 + sitarBias * 0.06 - psyBias * 0.025,
          sitarBias > 0.38 ? 'square' : 'triangle',
          volume * (0.54 + sitarBias * 0.16 + psyBias * 0.1),
          2 + sitarBias * 2.8 + psyBias * 2.2,
          1200 + sitarBias * 1700 + psyBias * 600,
          1
        ),
        createScheduledToneSpec(
          freq * (1.46 + sitarBias * 0.22),
          offset + 0.008,
          0.095 + sitarBias * 0.04 - psyBias * 0.015,
          sitarBias > 0.62 ? 'sawtooth' : 'triangle',
          volume * (0.1 + sitarBias * 0.1 + psyBias * 0.05),
          2.6 + sitarBias * 1.4 + psyBias * 0.8,
          1850 + sitarBias * 1700 + psyBias * 900,
          0.28
        )
      );
      break;

    case 'granular_spark':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.075 + sitarBias * 0.035 - psyBias * 0.02,
          sitarBias > 0.54 ? 'square' : 'triangle',
          volume * (0.34 + sitarBias * 0.14 + psyBias * 0.06),
          3.2 + sitarBias * 1.4 + psyBias * 2.1,
          2400 + sitarBias * 1800 + psyBias * 1200,
          1
        ),
        createScheduledToneSpec(
          freq * (2.22 + sitarBias * 0.42),
          offset + 0.003,
          0.055 + sitarBias * 0.04 - psyBias * 0.015,
          sitarBias > 0.68 ? 'sawtooth' : 'sine',
          volume * (0.08 + sitarBias * 0.1),
          2.4 + sitarBias * 1 + psyBias * 0.9,
          3900 + sitarBias * 1300 + psyBias * 1400,
          0.22
        ),
        createScheduledToneSpec(
          freq * (3.36 + sitarBias * 0.3 + psyBias * 0.6),
          offset + 0.01,
          0.04 + sitarBias * 0.025 + psyBias * 0.015,
          psyBias > 0.6 ? 'square' : 'sine',
          volume * (0.05 + sitarBias * 0.04 + psyBias * 0.05),
          1.8 + psyBias * 1.1,
          5000 + sitarBias * 700 + psyBias * 1800,
          0.12
        )
      );
      break;

    case 'kalimba':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.18 + rawBrightness * 0.08 - rawHardness * 0.04,
          'triangle',
          volume * (0.72 + rawBrightness * 0.18 + rawHardness * 0.08),
          1.8 + rawHardness * 1.6,
          1800 + rawBrightness * 1200,
          1
        ),
        createScheduledToneSpec(
          freq * (2.04 + rawBrightness * 0.16),
          offset + 0.012,
          0.12 + rawBrightness * 0.06 - rawHardness * 0.03,
          'sine',
          volume * (0.16 + rawBrightness * 0.12),
          1.2,
          3000 + rawBrightness * 1000,
          0.28
        )
      );
      break;

    case 'gong':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.56 + rawBrightness * 0.22 - rawHardness * 0.06,
          'sine',
          volume * (0.68 + rawBrightness * 0.18),
          1.4 + rawHardness * 1.2,
          1200 + rawBrightness * 800,
          1
        ),
        createScheduledToneSpec(
          freq * (1.5 + rawBrightness * 0.08),
          offset + 0.02,
          0.42 + rawBrightness * 0.18 - rawHardness * 0.05,
          'triangle',
          volume * (0.2 + rawBrightness * 0.12),
          1.1,
          1800 + rawBrightness * 900,
          0.36
        ),
        createScheduledToneSpec(
          freq * (2.46 + rawBrightness * 0.22),
          offset + 0.06,
          0.28 + rawBrightness * 0.14 - rawHardness * 0.04,
          'sine',
          volume * (0.1 + rawBrightness * 0.08),
          1,
          2400 + rawBrightness * 700,
          0.18
        )
      );
      break;

    case 'chime':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.22 + rawBrightness * 0.08 - rawHardness * 0.03,
          'sine',
          volume * (0.54 + rawBrightness * 0.18 + rawHardness * 0.08),
          3.2 + rawHardness * 1.8,
          2800 + rawBrightness * 1600,
          1
        ),
        createScheduledToneSpec(
          freq * (2.5 + rawBrightness * 0.2),
          offset + 0.008,
          0.12 + rawBrightness * 0.06 - rawHardness * 0.02,
          'triangle',
          volume * (0.14 + rawBrightness * 0.12),
          2,
          4200 + rawBrightness * 1300,
          0.26
        ),
        createScheduledToneSpec(
          freq * (3.78 + rawBrightness * 0.26),
          offset + 0.016,
          0.09 + rawBrightness * 0.05 - rawHardness * 0.02,
          'sine',
          volume * (0.08 + rawBrightness * 0.08),
          1.4,
          5200,
          0.14
        )
      );
      break;

    case 'tine':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.14 + rawBrightness * 0.05 - rawHardness * 0.03,
          'triangle',
          volume * (0.62 + rawBrightness * 0.14 + rawHardness * 0.08),
          2.4 + rawHardness * 1.6,
          2200 + rawBrightness * 1200,
          1
        ),
        createScheduledToneSpec(
          freq * (2.08 + rawBrightness * 0.16),
          offset + 0.005,
          0.1 + rawBrightness * 0.04 - rawHardness * 0.02,
          'sine',
          volume * (0.12 + rawBrightness * 0.1),
          1.6,
          3400 + rawBrightness * 900,
          0.22
        )
      );
      break;

    case 'reed_tap':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.095 + sitarBias * 0.04 - psyBias * 0.02,
          sitarBias > 0.4 ? 'square' : 'triangle',
          volume * (0.5 + sitarBias * 0.12 + psyBias * 0.06),
          2.4 + sitarBias * 1.8 + psyBias * 1.2,
          1200 + sitarBias * 1200 + psyBias * 500,
          1
        ),
        createScheduledToneSpec(
          freq * (1.42 + sitarBias * 0.14),
          offset + 0.008,
          0.08 + sitarBias * 0.04 - psyBias * 0.015,
          'triangle',
          volume * (0.08 + sitarBias * 0.08),
          2.2,
          1800 + sitarBias * 1200 + psyBias * 500,
          0.2
        )
      );
      break;

    case 'blip':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.07 + rawBrightness * 0.02 - rawHardness * 0.015,
          'sine',
          volume * (0.42 + rawBrightness * 0.12 + rawHardness * 0.08),
          4 + rawHardness * 1.6,
          3600 + rawBrightness * 1600,
          1
        ),
        createScheduledToneSpec(
          freq * (2.22 + rawBrightness * 0.2),
          offset + 0.004,
          0.05 + rawBrightness * 0.02 - rawHardness * 0.012,
          'triangle',
          volume * (0.1 + rawBrightness * 0.08),
          2.4,
          5000,
          0.2
        )
      );
      break;

    case 'shimmer':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.36 + rawBrightness * 0.14 - rawHardness * 0.05,
          'sine',
          volume * (0.56 + rawBrightness * 0.18),
          2 + rawHardness * 1.2,
          2000 + rawBrightness * 1500,
          1
        ),
        createScheduledToneSpec(
          freq * (2.02 + rawBrightness * 0.12),
          offset + 0.04,
          0.28 + rawBrightness * 0.12 - rawHardness * 0.04,
          'triangle',
          volume * (0.16 + rawBrightness * 0.1),
          1.2,
          3200 + rawBrightness * 1300,
          0.28
        ),
        createScheduledToneSpec(
          freq * (3.04 + rawBrightness * 0.16),
          offset + 0.09,
          0.18 + rawBrightness * 0.08 - rawHardness * 0.03,
          'sine',
          volume * (0.08 + rawBrightness * 0.06),
          1,
          4400 + rawBrightness * 1100,
          0.14
        )
      );
      break;

    case 'dust':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.1 + rawBrightness * 0.04 - rawHardness * 0.02,
          'triangle',
          volume * (0.36 + rawBrightness * 0.12 + rawHardness * 0.06),
          3.8 + rawHardness * 1.8,
          3200 + rawBrightness * 1800,
          1
        ),
        createScheduledToneSpec(
          freq * (2.8 + rawBrightness * 0.24),
          offset + 0.006,
          0.07 + rawBrightness * 0.03 - rawHardness * 0.015,
          'sine',
          volume * (0.08 + rawBrightness * 0.08),
          2.1,
          5200,
          0.18
        )
      );
      break;

    case 'woodblock':
      mainTones.push(
        createScheduledToneSpec(
          freq,
          offset,
          0.05 + rawBrightness * 0.03 - rawHardness * 0.018,
          'triangle',
          volume * (0.58 + rawBrightness * 0.22 + rawHardness * 0.1),
          1 + rawHardness * 2.4,
          850 + rawBrightness * 1900,
          1
        ),
        createScheduledToneSpec(
          freq * (0.48 + rawBrightness * 0.1),
          offset,
          0.04 + rawBrightness * 0.02 - rawHardness * 0.015,
          'triangle',
          volume * (0.26 + rawBrightness * 0.16),
          1,
          520 + rawBrightness * 980,
          0.28
        )
      );
      break;

    default:
      break;
  }

  return { sitarBias, psyBias, introTones, mainTones, noiseAccentVolumeScale };
}

export interface ParticleTonePlanningRequest {
  freq: number;
  volume: number;
  when?: number;
  presetOverride?: string;
  particlePreset: string;
  particleGradientX: unknown;
  particleGradientY: unknown;
  impactPosition?: { x: number; y: number } | null;
  sustainExtended?: boolean;
  sourceKind?: ParticleSourceKind;
}

export interface ParticleTonePlanningResult {
  selectionId: string;
  playbackRoute: ParticleSound;
  synthPresetId: string;
  offset: number;
  axes: ParticleTonePlanAxes;
  synthTonePlan: ParticleSynthTonePlan;
}

/** Legacy `xwe` */
export function resolveParticleTonePlanningRequest(
  runtime: { currentTimeSec: number },
  request: ParticleTonePlanningRequest,
  deps: {
    resolveParticleSound: (selectionId: string) => ParticleSound;
    getSynthPresetOf: (sound: ParticleSound) => string;
    computeGradientAxes: (
      x: number,
      y: number,
      gradX: unknown,
      gradY: unknown
    ) => ParticleTonePlanAxes;
    random?: () => number;
  }
): ParticleTonePlanningResult {
  const selectionId = request.presetOverride ?? request.particlePreset;
  const playbackRoute = deps.resolveParticleSound(selectionId);
  const synthPresetId = deps.getSynthPresetOf(playbackRoute);
  const offset = request.when !== undefined ? Math.max(0, request.when - runtime.currentTimeSec) : 0;
  const axes = request.impactPosition
    ? deps.computeGradientAxes(
        request.impactPosition.x,
        request.impactPosition.y,
        request.particleGradientX,
        request.particleGradientY
      )
    : { brightness: 0, attackHardness: 0 };

  const rawPlan =
    playbackRoute.kind === 'sample' && request.sourceKind !== 'resident'
      ? PURE_SAMPLE_TONE_PLAN
      : resolveParticleSynthTonePlan({
          preset: synthPresetId,
          freq: request.freq,
          offset,
          volume: request.volume,
          axes,
          sampleRoute: playbackRoute.kind === 'sample',
          random: deps.random,
        });

  return {
    selectionId,
    playbackRoute,
    synthPresetId,
    offset,
    axes,
    synthTonePlan: stretchParticleTonePlan(rawPlan, request.sustainExtended === true),
  };
}

export interface ParticleRuntimeRequestAssemblyInput<TTarget = unknown> {
  freq: number;
  rootFreq?: number;
  volume: number;
  requestedAtMs?: number;
  when?: number;
  sourceKind: ParticleSourceKind;
  tonePlanning: ParticleTonePlanningResult;
  targetDestinations: TTarget[];
  sampleProfileMode?: string | null;
  sustainExtended?: boolean;
  previewDurationSec?: number;
}

export interface ParticleDispatchRequest<
  TPlan extends ParticleTransientPlanLike = ParticleTransientPlanLike,
  TBody extends ParticleBodyExciterProfileLike = ParticleBodyExciterProfileLike,
  TTarget = unknown,
> {
  freq: number;
  rootFreq?: number;
  volume: number;
  requestedAtMs?: number;
  when?: number;
  offset: number;
  sourceKind: ParticleSourceKind;
  sustainExtended: boolean;
  presetRoute: ParticleSound;
  synthTonePlan: ParticleSynthTonePlan;
  axes: ParticleTonePlanAxes;
  targetDestinations: TTarget[];
  transientPlan: TPlan;
  bodyVoiceBudget: number;
  sampleProfileMode: string;
  previewDurationSec?: number;
  bodyProfile: TBody | null;
  sourceFenceId?: string;
  sourceFenceGeneration?: number;
}

export interface ParticleRuntimeRequestAssemblyResult<
  TPlan extends ParticleTransientPlanLike = ParticleTransientPlanLike,
  TBody extends ParticleBodyExciterProfileLike = ParticleBodyExciterProfileLike,
  TTarget = unknown,
> {
  dispatchRequest: ParticleDispatchRequest<TPlan, TBody, TTarget>;
  transientPlan: TPlan;
  bodyVoiceBudget: number;
  sampleProfileMode: string;
}

/** Legacy `cwe` */
export function assembleParticleRuntimeRequest<
  TPlan extends ParticleTransientPlanLike,
  TBody extends ParticleBodyExciterProfileLike,
  TTarget = unknown,
>(
  runtime: {
    beginTransientEvent: (source: 'particle', requestedVoices: number, intensity: number) => TPlan;
  },
  input: ParticleRuntimeRequestAssemblyInput<TTarget>,
  deps: {
    getBodyProfile: (presetId: string, axes: ParticleTonePlanAxes) => TBody;
    getTransientDemand: (presetId: string) => number;
  }
): ParticleRuntimeRequestAssemblyResult<TPlan, TBody, TTarget> {
  const { tonePlanning } = input;
  const { brightness, attackHardness } = tonePlanning.axes;
  const sampleProfileMode = input.sampleProfileMode ?? DEFAULT_PARTICLE_SAMPLE_PROFILE_MODE;

  if (tonePlanning.playbackRoute.kind === 'sample' && input.sourceKind !== 'resident') {
    const transientPlan = runtime.beginTransientEvent(
      'particle',
      1,
      resolveParticleTransientIntensity(input.volume, brightness, attackHardness)
    );
    return {
      dispatchRequest: {
        freq: input.freq,
        rootFreq: input.rootFreq,
        volume: input.volume,
        requestedAtMs: input.requestedAtMs,
        when: input.when,
        offset: tonePlanning.offset,
        sourceKind: input.sourceKind,
        sustainExtended: input.sustainExtended === true,
        presetRoute: tonePlanning.playbackRoute,
        synthTonePlan: tonePlanning.synthTonePlan,
        axes: tonePlanning.axes,
        targetDestinations: input.targetDestinations,
        transientPlan,
        bodyVoiceBudget: 0,
        sampleProfileMode,
        previewDurationSec: input.previewDurationSec,
        bodyProfile: null,
      },
      transientPlan,
      bodyVoiceBudget: 0,
      sampleProfileMode,
    };
  }

  const bodyProfile = deps.getBodyProfile(tonePlanning.synthPresetId, tonePlanning.axes);
  const bodyVoices = Math.min(4, bodyProfile.voices.length) + (bodyProfile.noiseGain > 0 ? 1 : 0);
  const synthVoices =
    tonePlanning.synthTonePlan.introTones.length +
    (tonePlanning.playbackRoute.kind === 'sample' ? 1 : tonePlanning.synthTonePlan.mainTones.length) +
    (tonePlanning.synthTonePlan.noiseAccentVolumeScale !== null ? 1 : 0);

  const transientPlan = runtime.beginTransientEvent(
    'particle',
    Math.max(deps.getTransientDemand(tonePlanning.synthPresetId), synthVoices) + bodyVoices,
    resolveParticleTransientIntensity(input.volume, brightness, attackHardness)
  );
  const bodyVoiceBudget = resolveParticleBodyVoiceBudget(transientPlan);

  return {
    dispatchRequest: {
      freq: input.freq,
      rootFreq: input.rootFreq,
      volume: input.volume,
      requestedAtMs: input.requestedAtMs,
      when: input.when,
      offset: tonePlanning.offset,
      sourceKind: input.sourceKind,
      sustainExtended: input.sustainExtended === true,
      presetRoute: tonePlanning.playbackRoute,
      synthTonePlan: tonePlanning.synthTonePlan,
      axes: tonePlanning.axes,
      targetDestinations: input.targetDestinations,
      transientPlan,
      bodyVoiceBudget,
      sampleProfileMode,
      bodyProfile,
    },
    transientPlan,
    bodyVoiceBudget,
    sampleProfileMode,
  };
}

/** Legacy `Mwe` */
export function adaptScheduledTonePlayer<TTargets, TOptions, TResult>(
  playTone: (
    freq: number,
    offset: number,
    dur: number,
    type: ParticleOscillatorWave,
    volume: number,
    q: number,
    cutoff: number,
    targets: TTargets,
    options: TOptions
  ) => TResult
): (tone: ParticleScheduledToneSpec, targets: TTargets, options: TOptions) => TResult {
  return (tone, targets, options) =>
    playTone(
      tone.freq,
      tone.offset,
      tone.dur,
      tone.type,
      tone.volume,
      tone.q,
      tone.cutoff,
      targets,
      options
    );
}

/** Legacy `wwe` */
export function createParticlePlaybackDispatchRuntime<
  TCtx,
  TOut,
  TTargets,
  TOptions,
  TPlayResult,
  TNoise,
  TBody,
  TRecord,
  TTransient,
  TGetCtx,
  TGetPreset,
  TGetGen,
>(args: {
  ctx: TCtx;
  getMainOutput: TOut;
  playScheduledTone: (
    freq: number,
    offset: number,
    dur: number,
    type: ParticleOscillatorWave,
    volume: number,
    q: number,
    cutoff: number,
    targets: TTargets,
    options: TOptions
  ) => TPlayResult;
  playNoiseAccent: TNoise;
  triggerBodyExciter: TBody;
  recordAudioPressureCount: TRecord;
  transientRuntime: TTransient;
  getLiveContext: TGetCtx;
  getLiveParticlePreset: TGetPreset;
  getLiveParticleSourceGeneration: TGetGen;
}) {
  return {
    ctx: args.ctx,
    getMainOutput: args.getMainOutput,
    playScheduledTone: adaptScheduledTonePlayer(args.playScheduledTone),
    playNoiseAccent: args.playNoiseAccent,
    triggerBodyExciter: args.triggerBodyExciter,
    recordAudioPressureCount: args.recordAudioPressureCount,
    transientRuntime: args.transientRuntime,
    getLiveContext: args.getLiveContext,
    getLiveParticlePreset: args.getLiveParticlePreset,
    getLiveParticleSourceGeneration: args.getLiveParticleSourceGeneration,
  };
}

/** Legacy `Hwe` */
export function buildParticleToneDispatchOptions<TPlan>(
  plan: TPlan,
  prominence: number,
  intendedStartTimeSec: number | undefined,
  heldLong?: boolean
): {
  source: 'particle';
  plan: TPlan;
  prominence: number;
  intendedStartTimeSec: number | undefined;
  heldLong: boolean;
} {
  return {
    source: 'particle',
    plan,
    prominence,
    intendedStartTimeSec,
    heldLong: heldLong === true,
  };
}

/** Legacy `Vwe` */
export function resolveParticleToneIntendedStartSec(
  request: { when?: number; offset: number },
  tone: { offset: number }
): number | undefined {
  if (request.when === undefined || !Number.isFinite(request.when)) {
    return undefined;
  }
  const deltaSec = Math.max(0, tone.offset - request.offset);
  return request.when + deltaSec;
}

/* ============================================================================
 * 5. Particle FX Snapshot Cache & Aux Target Collection
 *    (legacy `Rwe`, `__xenP3CParticleFX`, `__XenP3CParticleFXMatches`, `__XenP3CPrepareParticleFX`, `Cwe`)
 * ========================================================================== */

export const P3C_PARTICLE_FX_KEYS = [
  'transientDriveParticles',
  'psychedelicSpiralParticles',
  'collectiveMemoryParticles',
  'schwarmdeuterParticles',
  'myzelPostFxParticles',
] as const;

export type ParticleFxNodeKey = (typeof P3C_PARTICLE_FX_KEYS)[number];

export interface EnsureParticleFxRoutesArgs<TCtx = unknown> {
  ctx: TCtx;
  ensureCollectiveMemoryFx: (ctx: TCtx) => void;
  ensurePsychedelicSpiralDevice: (ctx: TCtx) => void;
  ensureTransientDriveDevice: (ctx: TCtx) => void;
  ensureSchwarmdeuterDevice: (ctx: TCtx) => void;
  ensureMyzelPostFxRouter: (ctx: TCtx) => void;
}

/** Legacy `Rwe` */
export function ensureParticleFxRoutes<TCtx>(args: EnsureParticleFxRoutesArgs<TCtx>): void {
  args.ensureCollectiveMemoryFx(args.ctx);
  args.ensurePsychedelicSpiralDevice(args.ctx);
  args.ensureTransientDriveDevice(args.ctx);
  args.ensureSchwarmdeuterDevice(args.ctx);
  args.ensureMyzelPostFxRouter(args.ctx);
}

export interface ParticleFxSnapshotCache {
  matches(ctx: object | null | undefined, targets: Record<string, unknown> | null | undefined): boolean;
  prepare<TCtx extends { state?: string }>(
    runtime: EnsureParticleFxRoutesArgs<TCtx> | null | undefined,
    getTargets: (() => Record<string, unknown>) | unknown
  ): boolean;
}

/** Legacy `__xenP3CParticleFX` + `__XenP3CParticleFXMatches` + `__XenP3CPrepareParticleFX` */
export function createParticleFxSnapshotCache(): ParticleFxSnapshotCache {
  const snapshots = new WeakMap<object, { nodes: Record<string, unknown>; keys: readonly string[] }>();

  const matches = (
    ctx: object | null | undefined,
    targets: Record<string, unknown> | null | undefined
  ): boolean => {
    if (!ctx || !targets) return false;
    const entry = snapshots.get(ctx);
    if (!entry) return false;
    for (const key of entry.keys) {
      if (entry.nodes[key] !== targets[key]) return false;
    }
    return true;
  };

  const prepare = <TCtx extends { state?: string }>(
    runtime: EnsureParticleFxRoutesArgs<TCtx> | null | undefined,
    getTargets: (() => Record<string, unknown>) | unknown
  ): boolean => {
    if (!runtime?.ctx || runtime.ctx.state !== 'running' || typeof getTargets !== 'function') {
      return false;
    }
    const existingTargets = (getTargets as () => Record<string, unknown>)();
    if (matches(runtime.ctx, existingTargets)) {
      return true;
    }
    ensureParticleFxRoutes(runtime);
    const nextNodes = (getTargets as () => Record<string, unknown>)();
    snapshots.set(runtime.ctx, { nodes: nextNodes, keys: [...P3C_PARTICLE_FX_KEYS] });
    return true;
  };

  return { matches, prepare };
}

export interface BuildParticleAuxTargetsArgs<TNode = unknown> {
  targetDestination?: TNode | null;
  transientDriveParticles?: TNode | null;
  psychedelicSpiralParticles?: TNode | null;
  collectiveMemoryParticles?: TNode | null;
  schwarmdeuterParticles?: TNode | null;
  myzelPostFxParticles?: TNode | null;
}

/** Legacy `Cwe` */
export function buildParticleAuxTargets<TNode>(
  args: BuildParticleAuxTargetsArgs<TNode>,
  isTargetAlive: (node: TNode | null | undefined) => boolean = (node) => Boolean(node)
): TNode[] {
  const candidates: Array<TNode | null | undefined> = [
    args.targetDestination,
    args.transientDriveParticles,
    args.psychedelicSpiralParticles,
    args.collectiveMemoryParticles,
    args.schwarmdeuterParticles,
    args.myzelPostFxParticles,
  ];
  return candidates.filter((node): node is TNode => isTargetAlive(node));
}

/* ============================================================================
 * 6. Sample Pitch Anchor & Async Ownership Fence (legacy `Ry`, `kwe`, `y9`, `__xenAsyncSampleOwned`)
 * ========================================================================== */

/** Legacy `Ry` */
export function normalizeSampleAnchorHz(value: number | null | undefined): number | null {
  return value && Number.isFinite(value) && value > 24 ? clampNumLo(value, 24, 6000) : null;
}

/** Legacy `kwe` */
export function alignHzToNearestOctave(anchorHz: number, targetHz: number): number {
  const safeAnchor = normalizeSampleAnchorHz(anchorHz) ?? 220;
  const safeTarget = normalizeSampleAnchorHz(targetHz) ?? safeAnchor;
  const octaveShift = Math.round(Math.log2(safeTarget / safeAnchor));
  return clampNumLo(safeAnchor * Math.pow(2, octaveShift), 24, 6000);
}

export type SampleAnchorSource =
  | 'sample-manual'
  | 'sample-manual-octaved'
  | 'sample-estimated'
  | 'sample-estimated-octaved'
  | 'wave-root'
  | 'particle-freq';

export interface ResolveParticleSampleAnchorArgs {
  loadedBaseHz?: number | null;
  loadedBaseHzSource?: 'estimated' | 'manual' | null;
  rootFreq?: number | null;
  baseFreq: number;
}

export interface ResolvedParticleSampleAnchor {
  anchorHz: number;
  source: SampleAnchorSource;
}

/** Legacy `y9` */
export function resolveParticleSampleAnchorHz(
  args: ResolveParticleSampleAnchorArgs
): ResolvedParticleSampleAnchor {
  const loadedBaseHz = normalizeSampleAnchorHz(args.loadedBaseHz);
  const rootFreq = normalizeSampleAnchorHz(args.rootFreq);
  const baseFreq = normalizeSampleAnchorHz(args.baseFreq) ?? 220;
  const source = args.loadedBaseHzSource ?? (loadedBaseHz ? 'estimated' : null);

  if (loadedBaseHz && rootFreq) {
    const octavedAnchor = alignHzToNearestOctave(loadedBaseHz, rootFreq);
    if (source === 'manual') {
      return { anchorHz: octavedAnchor, source: 'sample-manual-octaved' };
    }
    if (Math.abs(Math.log2(octavedAnchor / rootFreq)) <= 0.35) {
      return { anchorHz: octavedAnchor, source: 'sample-estimated-octaved' };
    }
    return { anchorHz: rootFreq, source: 'wave-root' };
  }

  if (loadedBaseHz) {
    return {
      anchorHz: loadedBaseHz,
      source: source === 'manual' ? 'sample-manual' : 'sample-estimated',
    };
  }

  if (rootFreq) {
    return { anchorHz: rootFreq, source: 'wave-root' };
  }

  return { anchorHz: baseFreq, source: 'particle-freq' };
}

export interface AsyncSampleOwnershipCheckArgs {
  ctx?: { state?: string } | null;
  getLiveContext?: (() => unknown) | unknown;
  sourceFenceId?: unknown;
  getLiveParticlePreset?: (() => unknown) | unknown;
  sourceFenceGeneration?: unknown;
  getLiveParticleSourceGeneration?: (() => unknown) | unknown;
}

/** Legacy `__xenAsyncSampleOwned` (Ω1-C & Ω1-D async decode fence) */
export function isAsyncSampleOwned(args: AsyncSampleOwnershipCheckArgs): boolean {
  if (args.ctx?.state !== 'running') {
    return false;
  }
  if (typeof args.getLiveContext === 'function' && args.getLiveContext() !== args.ctx) {
    return false;
  }
  if (
    args.sourceFenceId != null &&
    typeof args.getLiveParticlePreset === 'function' &&
    args.getLiveParticlePreset() !== args.sourceFenceId
  ) {
    return false;
  }
  if (args.sourceFenceGeneration != null) {
    if (
      typeof args.getLiveParticleSourceGeneration !== 'function' ||
      args.getLiveParticleSourceGeneration() !== args.sourceFenceGeneration
    ) {
      return false;
    }
  }
  return true;
}

/* ============================================================================
 * 7. Elastic Grain Window Curve & Parameter Math (legacy `Iwe`, `Dwe`, `Owe`)
 * ========================================================================== */

/** Legacy `Iwe`: 96-sample sin(pi*r)^1.45 elastic grain envelope curve */
export const ELASTIC_GRAIN_WINDOW_CURVE: Float32Array = new Float32Array(96).map((_, index, arr) => {
  const ratio = arr.length <= 1 ? 0 : index / Math.max(1, arr.length - 1);
  return Math.sin(Math.PI * ratio) ** 1.45;
});

export interface ElasticGrainParams {
  safeRate: number;
  grainDurOut: number;
  grainSpacing: number;
  jitterRatio: number;
}

/** Legacy `Dwe` */
export function computeElasticGrainParams(playbackRate: number, nominalDurSec: number): ElasticGrainParams {
  const safeRate = clampNumLo(playbackRate, 0.16, 9.5);
  const octaveDistance = Math.abs(Math.log2(Math.max(1e-4, safeRate)));
  const grainDurOut = clampNumLo(0.088 - octaveDistance * 0.008 + nominalDurSec * 0.11, 0.058, 0.2);
  const grainSpacing = Math.max(0.004, grainDurOut * (1 - 0.9));
  return { safeRate, grainDurOut, grainSpacing, jitterRatio: 0.004 };
}

/** Legacy `Owe` */
export function computeElasticGrainStartSec(
  job: { noteStart: number; nominalDur: number; grainSpacing: number },
  grainIndex: number
): number {
  return job.noteStart + Math.min(job.nominalDur, grainIndex * job.grainSpacing);
}

/** Gain-normalized copy of `ELASTIC_GRAIN_WINDOW_CURVE` for live sample profiles */
export function buildNormalizedElasticGrainCurve(overlap: number): Float32Array {
  const scale = Math.min(1, 2 / Math.max(1, overlap));
  return Float32Array.from(ELASTIC_GRAIN_WINDOW_CURVE, (val) => val * scale);
}
