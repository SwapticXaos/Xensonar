/**
 * Live Room — Workspace Sanitization, Wave/Sector-Pulse Caps, Mode Resolution & Input Helpers.
 *
 * Strictly typed, zero-DOM domain logic extracted from `src/rhythm/04_workspace_and_transport.js`.
 * Compiled into `js-010-main-bundle` as `__XenTs_workspaceAndTransport`.
 */

// ---------------------------------------------------------------------------
// 1. Rhythm Workspace Snapshot & Prototype-Safe Storage Sanitization
// ---------------------------------------------------------------------------

export const RHYTHM_STORAGE_MAX_BYTES = 131072;
export const RHYTHM_OBJECT_VALUE_MAX_BYTES = 32768;
export const RHYTHM_STRING_VALUE_MAX_LEN = 512;

export function isRhythmStorageKey(key: string): boolean {
  return /^(?:drum|bass)/.test(key) || key === 'grooveSwing' || key === 'quantizeBpm';
}

export function extractRhythmSnapshot(
  params: Record<string, unknown> | null | undefined
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!params) return out;
  for (const key in params) {
    if (!Object.prototype.hasOwnProperty.call(params, key) || !isRhythmStorageKey(key)) continue;
    const value = params[key];
    if (value === undefined) continue;
    if (typeof value === 'number' && !Number.isFinite(value)) continue;
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      (value !== null && typeof value === 'object')
    ) {
      out[key] = value;
    }
  }
  return out;
}

export interface RestoreRhythmOptions {
  readonly rawJson: string | null | undefined;
  readonly defaults: Record<string, unknown>;
  readonly bassScratchId: string;
  readonly hasValidBassScratchDraft: boolean;
}

/**
 * Parses and sanitizes a persisted rhythm localStorage payload against `defaults`,
 * stripping prototype-pollution keys and reconciling missing bass scratch drafts.
 */
export function sanitizeRestoredRhythmPatch(
  opts: RestoreRhythmOptions
): Record<string, unknown> {
  const { rawJson, defaults, bassScratchId, hasValidBassScratchDraft } = opts;
  if (!rawJson || rawJson.length > RHYTHM_STORAGE_MAX_BYTES) return defaults;
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return defaults;
    const record = parsed as Record<string, unknown>;
    if (
      record.version !== 1 ||
      !record.params ||
      typeof record.params !== 'object' ||
      Array.isArray(record.params)
    ) {
      return defaults;
    }
    const storedParams = record.params as Record<string, unknown>;
    const patch: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(storedParams)) {
      if (!isRhythmStorageKey(key) || !Object.prototype.hasOwnProperty.call(defaults, key)) {
        continue;
      }
      const original = defaults[key];
      if (typeof value !== typeof original || (typeof value === 'number' && !Number.isFinite(value))) {
        continue;
      }
      if (value && typeof value === 'object') {
        if (Array.isArray(value) !== Array.isArray(original)) continue;
        // Convert through JSON to guarantee an owned plain structure without prototype keys.
        const serialized = JSON.stringify(value, (k, v) =>
          k === '__proto__' || k === 'constructor' || k === 'prototype' ? undefined : v
        );
        if (!serialized || serialized.length > RHYTHM_OBJECT_VALUE_MAX_BYTES) continue;
        patch[key] = JSON.parse(serialized) as unknown;
      } else if (
        (typeof value === 'string' && value.length <= RHYTHM_STRING_VALUE_MAX_LEN) ||
        typeof value === 'number' ||
        typeof value === 'boolean'
      ) {
        patch[key] = value;
      }
    }

    if (patch.bassClipId === bassScratchId && !hasValidBassScratchDraft) {
      patch.bassPatternMode = 'preset';
      patch.bassClipId = '';
    }
    return { ...defaults, ...patch };
  } catch {
    return defaults;
  }
}

// ---------------------------------------------------------------------------
// 2. Wave & Sector-Pulse Queue Caps & Wave Object Factories
// ---------------------------------------------------------------------------

export const WAVE_QUEUE_CAPS = Object.freeze({
  ripples: 32,
  sectorPulses: 18
});

export interface LiveWaveRecord {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxRadius: number;
  decay: string;
  direction: unknown;
  hitAgents: number[];
  launchedAtMs: number;
  timeLocked: boolean;
  displayRadius: number;
  displayPrevRadius: number;
}

export function computeWaveMaxRadius(
  waveRadius: number | undefined,
  baseWaveMaxRadius: number,
  clampValue: (v: number, lo: number, hi: number) => number
): number {
  return baseWaveMaxRadius * clampValue(waveRadius ?? 1, 0.35, 2.2);
}

export function resolveSectorPulseCap(maxSectorPulses: number | undefined): number {
  const cap = maxSectorPulses ?? WAVE_QUEUE_CAPS.sectorPulses;
  if (Number.isNaN(cap)) return WAVE_QUEUE_CAPS.sectorPulses;
  return Math.max(0, Math.min(WAVE_QUEUE_CAPS.sectorPulses, Math.floor(cap)));
}

export function createLiveWaveRecord(
  x: number,
  y: number,
  maxRadius: number,
  decay: string | undefined,
  direction: unknown,
  launchedAtMs: number
): LiveWaveRecord {
  return {
    x,
    y,
    radius: 0,
    life: 1,
    maxRadius,
    decay: decay ?? 'linear',
    direction,
    hitAgents: [],
    launchedAtMs,
    timeLocked: true,
    displayRadius: 0,
    displayPrevRadius: 0
  };
}

// ---------------------------------------------------------------------------
// 3. Spectral Forge Cut-Upload Scroll Intent Contract
// ---------------------------------------------------------------------------

export const CUT_UPLOAD_ORIGIN = 'cut-upload' as const;
export const MATERIAL_INTAKE_GATEWAY_TARGET = 'material-intake-gateway' as const;

export interface CutUploadScrollIntent {
  readonly reason: typeof CUT_UPLOAD_ORIGIN;
  readonly target: typeof MATERIAL_INTAKE_GATEWAY_TARGET;
  readonly token: string;
  readonly createdAt: number;
}

export function createCutUploadScrollIntent(
  sequence: number,
  createdAt: number = Date.now()
): CutUploadScrollIntent {
  return {
    reason: CUT_UPLOAD_ORIGIN,
    target: MATERIAL_INTAKE_GATEWAY_TARGET,
    token: `cut-upload:${sequence}`,
    createdAt
  };
}

export function isCutUploadScrollIntent(value: unknown): value is CutUploadScrollIntent {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.reason === CUT_UPLOAD_ORIGIN &&
    candidate.target === MATERIAL_INTAKE_GATEWAY_TARGET &&
    typeof candidate.token === 'string' &&
    candidate.token.length > 0 &&
    typeof candidate.createdAt === 'number' &&
    Number.isFinite(candidate.createdAt)
  );
}

// ---------------------------------------------------------------------------
// 4. Grid & Particle Mode Resolution Helpers
// ---------------------------------------------------------------------------

export interface ModeOptionLike {
  readonly value: string;
}

export function resolveSupportedMode(
  modes: readonly ModeOptionLike[],
  requestedMode: string
): string {
  return modes.some((option) => option.value === requestedMode)
    ? requestedMode
    : (modes[0]?.value ?? 'chromatic');
}

export function cycleModeValue(
  modes: readonly ModeOptionLike[],
  currentMode: string,
  delta: number
): string | null {
  const index = modes.findIndex((option) => option.value === currentMode);
  if (index === -1 || modes.length === 0) return null;
  const nextIndex = (index + delta + modes.length) % modes.length;
  return modes[nextIndex]?.value ?? null;
}

export function buildGridModeMuteIndices(
  enabledFlags: readonly unknown[],
  stepCount: number
): number[] {
  const muted: number[] = [];
  for (let i = 0; i < stepCount; i += 1) {
    if (!enabledFlags[i]) muted.push(i);
  }
  return muted;
}

// ---------------------------------------------------------------------------
// 5. Keyboard Input Helper Predicates
// ---------------------------------------------------------------------------

export interface KeyEventFlagsLike {
  readonly code?: string;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly altKey?: boolean;
}

export function isBackquoteHotkeyModeToggle(event: KeyEventFlagsLike): boolean {
  return event.code === 'Backquote' && !event.ctrlKey && !event.metaKey && !event.altKey;
}

export function resolveEventTimestampMs(
  eventTimeStamp: number,
  nowMs: number,
  maxSkewMs: number = 20
): number {
  const ts = Number(eventTimeStamp);
  return Number.isFinite(ts) && ts >= 0 && Math.abs(nowMs - ts) <= maxSkewMs ? ts : nowMs;
}
