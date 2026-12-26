/**
 * TS-MOD-49: Reversible Capability Surface & Runtime Environment Probe
 *
 * Principle: "Maximum functional coherence, minimum premature commitment."
 *
 * Provides a tiny, zero-DOM, zero-global-mutation capability registry and live-runtime
 * probe that separates WHAT XenSonar can compute/inspect from WHERE a room UI happens
 * to present it:
 *   1. Discoverability (`list`, `describe`, `snapshot`) — JSON-serializable metadata
 *      suitable for human DevTools diagnostics, regression tests, and future AI harnesses.
 *   2. Reversibility (`register` returns a disposer, `unregister` removes cleanly) —
 *      zero forced room migration and zero permanent architectural lock-in.
 *   3. Runtime Capability Probe (`probeRuntimeEnvironment`) — surfaces AudioWorklet /
 *      Blob Worker / sandbox restrictions explicitly instead of leaving AudioWorklet-only
 *      engines (Psy Lab, Nodal) silently mute in embedded sandboxes or sidepanels.
 *
 * Zone: PURE runtime/domain module (zero DOM, zero AudioNode construction, zero window.* writes).
 */

import {
  buildKeyboardFrequenciesFromPairs,
  buildUnshiftedAnchorKeyPairs,
  buildVisibleGridFrequencies,
  computeGridFrequencyRange,
  resolveGridStep,
  type BuildGridInput,
  type GridStepResolution,
  type ResolveGridStepInput,
} from './microtonalGridResolver';
import type { RoomBus, RoomBusDeliverOptions } from './roomBus';
import { BUILTIN_SPECTRAL_STAMP_RECIPES } from './spectralStampLibrary';
import {
  buildWorldExportV1,
  formatWorldSummary,
  type WorldDescriptor,
  type WorldExportV1,
} from './worldV1Storage';

export const CAPABILITY_REGISTRY_VERSION = 1 as const;

export type CapabilityMode = 'pure' | 'read' | 'handoff';

export type RuntimeRequirement =
  | 'audio-context'
  | 'audio-worklet'
  | 'blob-worker'
  | 'offline-audio'
  | 'indexed-db'
  | 'local-storage'
  | 'desktop-bridge'
  | 'room-bus';

export interface CapabilityMetadata {
  readonly id: string;
  readonly domain: string;
  readonly summary: string;
  readonly mode: CapabilityMode;
  readonly reversible: boolean;
  readonly requirements: readonly RuntimeRequirement[];
  readonly provenance: string;
}

export interface CapabilityDescriptor<TInput = unknown, TOutput = unknown>
  extends CapabilityMetadata {
  readonly invoke: (input: TInput) => TOutput;
}

export type CapabilityInvokeResult<TOutput = unknown> =
  | { readonly ok: true; readonly id: string; readonly value: TOutput }
  | { readonly ok: false; readonly id: string; readonly code: 'not-found' | 'error'; readonly error: string };

export interface CapabilityRegistryFilter {
  readonly domain?: string;
  readonly mode?: CapabilityMode;
}

export interface CapabilityRegistrySnapshot {
  readonly version: typeof CAPABILITY_REGISTRY_VERSION;
  readonly count: number;
  readonly domains: readonly string[];
  readonly capabilities: readonly CapabilityMetadata[];
}

export interface CapabilityRegistry {
  register<TInput, TOutput>(descriptor: CapabilityDescriptor<TInput, TOutput>): () => void;
  unregister(id: string): boolean;
  has(id: string): boolean;
  describe(id: string): CapabilityMetadata | null;
  list(filter?: CapabilityRegistryFilter): readonly CapabilityMetadata[];
  invoke<TInput = unknown, TOutput = unknown>(
    id: string,
    input?: TInput
  ): CapabilityInvokeResult<TOutput>;
  snapshot(): CapabilityRegistrySnapshot;
}

export type EngineAvailability = 'ready' | 'fallback' | 'blocked';

export interface EngineStatusReport {
  readonly status: EngineAvailability;
  readonly reason: string;
  readonly fallback: string | null;
}

export interface RuntimeProbeInput {
  readonly isSecureContext?: boolean | null;
  readonly hasAudioContext?: boolean;
  readonly hasAudioWorklet?: boolean;
  readonly hasWorker?: boolean;
  readonly hasBlobUrl?: boolean;
  readonly hasOfflineAudio?: boolean;
  readonly hasIndexedDb?: boolean;
  readonly hasLocalStorage?: boolean;
  readonly hasDesktopBridge?: boolean;
  readonly workletLoadFailures?: number;
  readonly lastWorkletError?: string | null;
  readonly workerLoadFailures?: number;
  readonly lastWorkerError?: string | null;
}

export interface RuntimeEnvironmentReport {
  readonly environment: 'desktop' | 'browser' | 'sandboxed-browser' | 'headless';
  readonly features: {
    readonly isSecureContext: boolean | null;
    readonly hasAudioContext: boolean;
    readonly hasAudioWorklet: boolean;
    readonly hasWorker: boolean;
    readonly hasBlobUrl: boolean;
    readonly hasOfflineAudio: boolean;
    readonly hasIndexedDb: boolean;
    readonly hasLocalStorage: boolean;
    readonly hasDesktopBridge: boolean;
    readonly workletLoadFailures: number;
    readonly lastWorkletError: string | null;
    readonly workerLoadFailures: number;
    readonly lastWorkerError: string | null;
  };
  readonly engines: {
    readonly particles: EngineStatusReport;
    readonly drums: EngineStatusReport;
    readonly classicSynth: EngineStatusReport;
    readonly psyLab: EngineStatusReport;
    readonly nodal: EngineStatusReport;
    readonly songStructure: EngineStatusReport;
  };
  readonly warnings: readonly string[];
}

export interface RuntimeTelemetrySnapshot {
  readonly workletLoadFailures?: number;
  readonly lastWorkletError?: string | null;
  readonly workerLoadFailures?: number;
  readonly lastWorkerError?: string | null;
}

export interface DefaultCapabilityDeps {
  readonly readRuntimeProbe?: () => RuntimeProbeInput;
  readonly getRoomBus?: () => RoomBus | null | undefined;
}

const CAPABILITY_ID_RE = /^[a-z][A-Za-z0-9_.-]{1,95}$/;

export function isValidCapabilityId(id: unknown): id is string {
  return typeof id === 'string' && CAPABILITY_ID_RE.test(id);
}

function toMetadata(descriptor: CapabilityMetadata): CapabilityMetadata {
  return Object.freeze({
    id: descriptor.id,
    domain: descriptor.domain,
    summary: descriptor.summary,
    mode: descriptor.mode,
    reversible: Boolean(descriptor.reversible),
    requirements: Object.freeze([...descriptor.requirements]),
    provenance: descriptor.provenance,
  });
}

/** Creates an isolated, zero-global CapabilityRegistry instance. */
export function createCapabilityRegistry(): CapabilityRegistry {
  const entries = new Map<string, CapabilityDescriptor<unknown, unknown>>();

  return {
    register<TInput, TOutput>(descriptor: CapabilityDescriptor<TInput, TOutput>): () => void {
      if (!isValidCapabilityId(descriptor.id)) {
        throw new TypeError(`Invalid capability id: ${String(descriptor.id)}`);
      }
      if (typeof descriptor.invoke !== 'function') {
        throw new TypeError(`Capability "${descriptor.id}" must provide an invoke() function.`);
      }
      const stored: CapabilityDescriptor<unknown, unknown> = {
        ...toMetadata(descriptor),
        invoke: descriptor.invoke as (input: unknown) => unknown,
      };
      entries.set(descriptor.id, stored);
      return () => {
        if (entries.get(descriptor.id) === stored) {
          entries.delete(descriptor.id);
        }
      };
    },

    unregister(id: string): boolean {
      return entries.delete(id);
    },

    has(id: string): boolean {
      return entries.has(id);
    },

    describe(id: string): CapabilityMetadata | null {
      const entry = entries.get(id);
      return entry ? toMetadata(entry) : null;
    },

    list(filter?: CapabilityRegistryFilter): readonly CapabilityMetadata[] {
      const out: CapabilityMetadata[] = [];
      for (const entry of entries.values()) {
        if (filter?.domain && entry.domain !== filter.domain) continue;
        if (filter?.mode && entry.mode !== filter.mode) continue;
        out.push(toMetadata(entry));
      }
      out.sort((a, b) => a.id.localeCompare(b.id));
      return Object.freeze(out);
    },

    invoke<TInput = unknown, TOutput = unknown>(
      id: string,
      input?: TInput
    ): CapabilityInvokeResult<TOutput> {
      const entry = entries.get(id);
      if (!entry) {
        return Object.freeze({
          ok: false,
          id,
          code: 'not-found',
          error: `Unknown capability: ${id}`,
        });
      }
      try {
        const value = entry.invoke(input) as TOutput;
        return Object.freeze({ ok: true, id, value });
      } catch (err) {
        return Object.freeze({
          ok: false,
          id,
          code: 'error',
          error: err instanceof Error ? err.message : String(err),
        });
      }
    },

    snapshot(): CapabilityRegistrySnapshot {
      const capabilities = this.list();
      const domains = Array.from(new Set(capabilities.map((c) => c.domain))).sort();
      return Object.freeze({
        version: CAPABILITY_REGISTRY_VERSION,
        count: capabilities.length,
        domains: Object.freeze(domains),
        capabilities,
      });
    },
  };
}

/** Collects a live RuntimeProbeInput from the ambient host without mutating any state. */
export function collectAmbientRuntimeProbe(
  telemetry?: RuntimeTelemetrySnapshot | null
): RuntimeProbeInput {
  const g = globalThis as Record<string, unknown>;
  const hasAudioContext =
    typeof g.AudioContext === 'function' || typeof g.webkitAudioContext === 'function';
  const hasOfflineAudio =
    typeof g.OfflineAudioContext === 'function' || typeof g.webkitOfflineAudioContext === 'function';
  const hasAudioWorklet = typeof g.AudioWorkletNode === 'function';
  const hasWorker = typeof g.Worker === 'function';
  const urlObj = g.URL as { createObjectURL?: unknown } | undefined;
  const hasBlobUrl = typeof g.Blob === 'function' && typeof urlObj?.createObjectURL === 'function';
  const hasIndexedDb = typeof g.indexedDB !== 'undefined' && g.indexedDB !== null;
  let hasLocalStorage = false;
  try {
    hasLocalStorage = typeof g.localStorage !== 'undefined' && g.localStorage !== null;
  } catch {
    hasLocalStorage = false;
  }
  const hasDesktopBridge = Boolean(g.electronAPI || g.__xenDesktopRuntime);
  const isSecureContext = typeof g.isSecureContext === 'boolean' ? g.isSecureContext : null;

  return {
    isSecureContext,
    hasAudioContext,
    hasAudioWorklet,
    hasWorker,
    hasBlobUrl,
    hasOfflineAudio,
    hasIndexedDb,
    hasLocalStorage,
    hasDesktopBridge,
    workletLoadFailures: Math.max(0, Math.floor(telemetry?.workletLoadFailures ?? 0)),
    lastWorkletError: telemetry?.lastWorkletError ?? null,
    workerLoadFailures: Math.max(0, Math.floor(telemetry?.workerLoadFailures ?? 0)),
    lastWorkerError: telemetry?.lastWorkerError ?? null,
  };
}

/**
 * Evaluates live-audio engine readiness and sandbox constraints from a RuntimeProbeInput.
 * Explicitly identifies when AudioWorklet-only engines (Psy Lab, Nodal) are blocked even
 * while standard Web Audio engines (Particles, Drums fallback, Classic Synth) still sound.
 */
export function probeRuntimeEnvironment(input?: RuntimeProbeInput): RuntimeEnvironmentReport {
  const raw = input ?? collectAmbientRuntimeProbe();
  const isSecureContext = typeof raw.isSecureContext === 'boolean' ? raw.isSecureContext : null;
  const hasAudioContext = Boolean(raw.hasAudioContext);
  const hasAudioWorklet = Boolean(raw.hasAudioWorklet);
  const hasWorker = Boolean(raw.hasWorker);
  const hasBlobUrl = Boolean(raw.hasBlobUrl);
  const hasOfflineAudio = Boolean(raw.hasOfflineAudio);
  const hasIndexedDb = Boolean(raw.hasIndexedDb);
  const hasLocalStorage = Boolean(raw.hasLocalStorage);
  const hasDesktopBridge = Boolean(raw.hasDesktopBridge);
  const workletLoadFailures = Math.max(0, Math.floor(raw.workletLoadFailures ?? 0));
  const lastWorkletError = raw.lastWorkletError ?? null;
  const workerLoadFailures = Math.max(0, Math.floor(raw.workerLoadFailures ?? 0));
  const lastWorkerError = raw.lastWorkerError ?? null;

  const workletUsable = hasAudioContext && hasAudioWorklet && isSecureContext !== false && workletLoadFailures === 0;
  const blobWorkerUsable = hasWorker && hasBlobUrl && workerLoadFailures === 0;

  const environment: RuntimeEnvironmentReport['environment'] = hasDesktopBridge
    ? 'desktop'
    : !hasAudioContext
      ? 'headless'
      : !workletUsable || !blobWorkerUsable || !hasLocalStorage
        ? 'sandboxed-browser'
        : 'browser';

  const particles: EngineStatusReport = hasAudioContext
    ? { status: 'ready', reason: 'Standard Web Audio nodes available.', fallback: null }
    : { status: 'blocked', reason: 'AudioContext unavailable in this host.', fallback: null };

  const drums: EngineStatusReport = !hasAudioContext
    ? { status: 'blocked', reason: 'AudioContext unavailable in this host.', fallback: null }
    : workletUsable
      ? {
          status: 'ready',
          reason: 'Resident AudioWorklet drum voice host available.',
          fallback: 'legacy-web-audio',
        }
      : {
          status: 'fallback',
          reason: 'AudioWorklet unavailable or blocked; native Web Audio drum fallback active (timer jitter may affect dynamics).',
          fallback: 'legacy-web-audio',
        };

  const classicSynth: EngineStatusReport = !hasAudioContext
    ? { status: 'blocked', reason: 'AudioContext unavailable in this host.', fallback: null }
    : workletUsable
      ? {
          status: 'ready',
          reason: 'C11 Direct-Synth AudioWorklet available.',
          fallback: 'legacy-web-audio',
        }
      : {
          status: 'fallback',
          reason: 'AudioWorklet unavailable or blocked; standard OscillatorNode fallback active.',
          fallback: 'legacy-web-audio',
        };

  const psyLab: EngineStatusReport = workletUsable
    ? { status: 'ready', reason: 'Psy Lab AudioWorklet (xen-psylab-v1) available.', fallback: null }
    : {
        status: 'blocked',
        reason:
          workletLoadFailures > 0
            ? `AudioWorklet module load failed (${lastWorkletError ?? 'blocked by CSP/sandbox'}); Psy Lab has no legacy fallback.`
            : 'AudioWorklet unavailable (non-secure context or restricted sandbox); Psy Lab has no legacy fallback.',
        fallback: null,
      };

  const nodal: EngineStatusReport =
    workletUsable && blobWorkerUsable
      ? { status: 'ready', reason: 'Nodal AudioWorklet and Blob Worker available.', fallback: null }
      : {
          status: 'blocked',
          reason: !workletUsable && !blobWorkerUsable
            ? 'Both AudioWorklet and Blob Worker are unavailable/blocked; Nodal has no legacy fallback.'
            : !workletUsable
              ? `AudioWorklet unavailable/blocked (${lastWorkletError ?? 'sandbox restriction'}); Nodal has no legacy fallback.`
              : `Blob Worker unavailable/blocked (${lastWorkerError ?? 'sandbox restriction'}); Nodal has no legacy fallback.`,
          fallback: null,
        };

  const songStructure: EngineStatusReport = blobWorkerUsable
    ? {
        status: 'ready',
        reason: 'Background Blob Worker analysis available.',
        fallback: 'main-thread-direct',
      }
    : {
        status: 'fallback',
        reason: 'Blob Worker unavailable; direct main-thread song structure analysis remains usable.',
        fallback: 'main-thread-direct',
      };

  const warnings: string[] = [];
  if (hasAudioContext && !workletUsable) {
    warnings.push(
      'AudioWorklet is unavailable or blocked in this environment: Psy Lab (WaveStarter default "Barber Spiral") and Nodal (Keyboard default "troodle") will remain silent. Switch to Classic Synth presets or open outside an embedded sandbox.'
    );
  }
  if (hasAudioContext && workletUsable && !blobWorkerUsable) {
    warnings.push(
      'Blob Worker is unavailable or blocked: Nodal instruments (Keyboard default "troodle") cannot prepare synthesis plans.'
    );
  }

  return Object.freeze({
    environment,
    features: Object.freeze({
      isSecureContext,
      hasAudioContext,
      hasAudioWorklet,
      hasWorker,
      hasBlobUrl,
      hasOfflineAudio,
      hasIndexedDb,
      hasLocalStorage,
      hasDesktopBridge,
      workletLoadFailures,
      lastWorkletError,
      workerLoadFailures,
      lastWorkerError,
    }),
    engines: Object.freeze({
      particles: Object.freeze(particles),
      drums: Object.freeze(drums),
      classicSynth: Object.freeze(classicSynth),
      psyLab: Object.freeze(psyLab),
      nodal: Object.freeze(nodal),
      songStructure: Object.freeze(songStructure),
    }),
    warnings: Object.freeze(warnings),
  });
}

export interface BuildGridCapabilityInput extends Omit<BuildGridInput, 'range'> {
  readonly range?: BuildGridInput['range'];
}

export interface BuildGridCapabilityOutput {
  readonly range: BuildGridInput['range'];
  readonly visibleHz: readonly number[];
  readonly keyboardHz: readonly number[];
}

export interface RoomHandoffCapabilityInput {
  readonly topic: string;
  readonly detail: unknown;
  readonly options?: RoomBusDeliverOptions;
}

/**
 * Creates a CapabilityRegistry pre-populated with XenSonar's core unbound pure/read
 * capabilities. Every registration is reversible and touches zero rooms or DOM nodes.
 */
export function createDefaultCapabilityRegistry(
  deps: DefaultCapabilityDeps = {}
): CapabilityRegistry {
  const registry = createCapabilityRegistry();

  registry.register<RuntimeProbeInput | undefined, RuntimeEnvironmentReport>({
    id: 'runtime.probeEnvironment',
    domain: 'runtime',
    summary:
      'Inspects host Web Audio, AudioWorklet, Blob Worker, storage, and sandbox readiness for every live engine.',
    mode: 'read',
    reversible: true,
    requirements: [],
    provenance: 'src/ts/runtime/capabilityRegistry.ts',
    invoke: (overrideInput) =>
      probeRuntimeEnvironment(
        overrideInput ?? (deps.readRuntimeProbe ? deps.readRuntimeProbe() : collectAmbientRuntimeProbe())
      ),
  });

  registry.register<ResolveGridStepInput, GridStepResolution>({
    id: 'tuning.resolveStep',
    domain: 'tuning',
    summary:
      'Resolves a single microtonal degree across EDO, Just Intonation, or Bohlen-Pierce tritave (muted = explicit silence).',
    mode: 'pure',
    reversible: true,
    requirements: [],
    provenance: 'src/ts/runtime/microtonalGridResolver.ts',
    invoke: (input) => resolveGridStep(input),
  });

  registry.register<BuildGridCapabilityInput, BuildGridCapabilityOutput>({
    id: 'tuning.buildGrid',
    domain: 'tuning',
    summary:
      'Computes sorted visible grid frequencies and GRID-SHIFT-KBD-01 unshifted-anchor keyboard frequencies.',
    mode: 'pure',
    reversible: true,
    requirements: [],
    provenance: 'src/ts/runtime/microtonalGridResolver.ts',
    invoke: (input) => {
      const range = input.range ?? computeGridFrequencyRange(input.baseFreq);
      const fullInput: BuildGridInput = { ...input, range };
      const visibleHz = buildVisibleGridFrequencies(fullInput);
      const pairs = buildUnshiftedAnchorKeyPairs(fullInput);
      const keyboardHz = buildKeyboardFrequenciesFromPairs(input.baseFreq, pairs);
      return { range, visibleHz, keyboardHz };
    },
  });

  registry.register<
    { readonly world: WorldDescriptor; readonly exportedAt?: string },
    { readonly exportV1: WorldExportV1; readonly summary: string }
  >({
    id: 'worlds.buildExportV1',
    domain: 'worlds',
    summary:
      'Builds a validated version-1 Harmonic World snapshot and human-readable one-line summary.',
    mode: 'pure',
    reversible: true,
    requirements: [],
    provenance: 'src/ts/runtime/worldV1Storage.ts',
    invoke: (input) => ({
      exportV1: buildWorldExportV1(input.world, input.exportedAt),
      summary: formatWorldSummary(input.world),
    }),
  });

  registry.register<
    { readonly category?: string } | undefined,
    readonly {
      readonly id: string;
      readonly name: string;
      readonly description: string;
      readonly category: string;
      readonly width: number;
      readonly opCount: number;
    }[]
  >({
    id: 'forge.listProceduralStamps',
    domain: 'forge',
    summary:
      'Lists procedural Spectral Forge stamp recipes (metadata only, zero Float32Array allocation, no Forge UI needed).',
    mode: 'read',
    reversible: true,
    requirements: [],
    provenance: 'src/ts/runtime/spectralStampLibrary.ts',
    invoke: (filter) =>
      BUILTIN_SPECTRAL_STAMP_RECIPES.filter((r) => !filter?.category || r.category === filter.category).map(
        (r) =>
          Object.freeze({
            id: r.id,
            name: r.name,
            description: r.description,
            category: r.category,
            width: r.width,
            opCount: r.ops.length,
          })
      ),
  });

  registry.register<
    RoomHandoffCapabilityInput,
    { readonly delivered: boolean; readonly pending?: number; readonly reason?: string }
  >({
    id: 'room.handoff',
    domain: 'rooms',
    summary:
      'Dispatches a cross-room handoff via the active RoomBus mailbox without DOM clicks or polling loops.',
    mode: 'handoff',
    reversible: true,
    requirements: ['room-bus'],
    provenance: 'src/ts/runtime/roomBus.ts',
    invoke: (input) => {
      const bus = deps.getRoomBus?.();
      if (!bus) {
        return { delivered: false, reason: 'room-bus-unavailable' };
      }
      void bus.deliver(input.topic, input.detail, input.options);
      return { delivered: true, pending: bus.pending(input.topic) };
    },
  });

  return registry;
}
