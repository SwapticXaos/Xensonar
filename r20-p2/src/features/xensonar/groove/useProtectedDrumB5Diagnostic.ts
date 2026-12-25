import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { createDrumNoiseTableData } from '../../resonance/drumRenderRecipe';
import type { DrumConfigEntry } from '../drumConfigLibraryTypes';
import type { AppNexusParams } from '../rooms/nexusParamsInitialState';
import { sanitizeDrumLaneKitOverrides } from './drumKitRouting';
import { readDrumStyle } from './groovePlaybackHelpers';
import { resolveClassicDrumProgram, resolveExportedDrumProgram } from './resolvedDrumProgram';
import { compileResolvedDrumProgramPcmBank } from './resolvedDrumPcmBank';
import { prepareProtectedDrumProgram } from './prepareProtectedDrumProgram';
import { isRhythmForgeDrumPattern } from '../drumPatternMachine';
import { getQuantizeStepSeconds } from '../rooms/resonanceRuntimeMath';
import { PROTECTED_DRUM_B5_WORKLET_PROCESSOR_SOURCE } from './protectedDrumB5WorkletProcessorSource.generated';
import { ensureDrumMixBusRuntime, ensureFinalMixBusRuntime, type LiveMasterBusRuntimeRefs } from '../audio/liveMasterBusRuntimeBoundary';
import { connectAudioGraphNode, type ManagedAudioGraphConnection } from '../audio/audioGraphConnectionRegistry';

export type ProtectedDrumB5Mode = 'off' | 'direct' | 'master';
export type ProtectedDrumB5Status = 'off' | 'waiting-audio' | 'unsupported-rhythmforge' | 'compiling' | 'armed' | 'running' | 'error';

export type ProtectedDrumB5Diagnostic = {
  readonly mode: ProtectedDrumB5Mode;
  readonly status: ProtectedDrumB5Status;
  readonly ownsBeatRef: MutableRefObject<boolean>;
  readonly message: string;
};

export type UseProtectedDrumB5DiagnosticArgs = {
  readonly audioCtx: AudioContext | null;
  readonly nexusActive: boolean;
  readonly params: AppNexusParams;
  readonly selectedExportedDrumConfig: DrumConfigEntry | null;
  readonly liveMasterBusRuntimeRefs: LiveMasterBusRuntimeRefs;
};

const moduleReadyByContext = new WeakMap<BaseAudioContext, Promise<void>>();
const PROCESSOR_NAME = 'xensonar-protected-drum-b5';

function readMode(): ProtectedDrumB5Mode {
  if (typeof window === 'undefined') return 'off';
  const explicit = new URL(window.location.href).searchParams.get('bdrumB5')?.toLowerCase();
  if (explicit === 'direct' || explicit === 'master') return explicit;
  const path = window.location.pathname.toLowerCase();
  if (path.includes('b5_direct')) return 'direct';
  if (path.includes('b5_master')) return 'master';
  return 'off';
}

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function ensureProcessorModule(ctx: AudioContext): Promise<void> {
  const existing = moduleReadyByContext.get(ctx);
  if (existing) return existing;
  const pending = (async () => {
    const blob = new Blob([PROTECTED_DRUM_B5_WORKLET_PROCESSOR_SOURCE], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    try {
      await ctx.audioWorklet.addModule(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  })();
  moduleReadyByContext.set(ctx, pending);
  try {
    await pending;
  } catch (error) {
    moduleReadyByContext.delete(ctx);
    throw error;
  }
}

function ensureBadge(mode: ProtectedDrumB5Mode) {
  if (typeof document === 'undefined' || mode === 'off') return null;
  const id = 'xensonar-bdrum-b5-badge';
  let el = document.getElementById(id) as HTMLDivElement | null;
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    Object.assign(el.style, {
      position: 'fixed', right: '12px', top: '12px', zIndex: '2147483647',
      padding: '7px 10px', borderRadius: '7px', font: '600 11px/1.2 monospace',
      background: 'rgba(5,10,18,.88)', color: '#d9f7ff', border: '1px solid rgba(120,220,255,.45)',
      pointerEvents: 'none', letterSpacing: '.02em',
    });
    document.body.appendChild(el);
  }
  return el;
}

export function useProtectedDrumB5Diagnostic(args: UseProtectedDrumB5DiagnosticArgs): ProtectedDrumB5Diagnostic {
  const mode = useMemo(readMode, []);
  const ownsBeatRef = useRef(false);
  const revisionRef = useRef(0);
  const [status, setStatus] = useState<ProtectedDrumB5Status>(mode === 'off' ? 'off' : 'waiting-audio');
  const [message, setMessage] = useState(mode === 'off' ? 'B5 off' : 'waiting for audio');

  const p = args.params;
  useEffect(() => {
    const badge = ensureBadge(mode);
    if (badge) badge.textContent = `B-DRUM B5-${mode === 'direct' ? 'A DIRECT' : 'B MASTER'} · ${status}`;
    return undefined;
  }, [mode, status]);

  useEffect(() => {
    ownsBeatRef.current = false;
    if (mode === 'off') {
      setStatus('off');
      setMessage('B5 off');
      return;
    }
    if (!args.audioCtx || !args.nexusActive || !p.drumActive) {
      setStatus('waiting-audio');
      setMessage('waiting for active audio + drums');
      return;
    }
    if (p.drumConfigMode !== 'exported' && isRhythmForgeDrumPattern(p.drumPattern)) {
      setStatus('unsupported-rhythmforge');
      setMessage('B5 diagnostic currently requires classic preset or exported drum config');
      return;
    }

    let cancelled = false;
    let node: AudioWorkletNode | null = null;
    let outputGain: GainNode | null = null;
    let nodeToGainConnection: ManagedAudioGraphConnection | null = null;
    let outputConnection: ManagedAudioGraphConnection | null = null;
    const ctx = args.audioCtx;
    const revision = ++revisionRef.current;

    const run = async () => {
      setStatus('compiling');
      setMessage('compiling exact PCM bodies');
      const stepDurationSec = getQuantizeStepSeconds(p.quantizeBpm, 16, 1);
      const style = readDrumStyle({
        drumEdge: p.drumEdge,
        drumSoftness: p.drumSoftness,
        drumAir: p.drumAir,
        drumSnap: p.drumSnap,
        grooveSwing: p.grooveSwing,
      });
      const laneKitOverrides = sanitizeDrumLaneKitOverrides(p.drumLaneKits);
      const sourceProgram = p.drumConfigMode === 'exported' && args.selectedExportedDrumConfig
        ? resolveExportedDrumProgram({
          entry: args.selectedExportedDrumConfig,
          stepDurationSec,
          drumLevel: p.drumVolume,
          drumStyle: style,
          runtimeGlobalKit: p.drumKit,
          laneKitOverrides,
        })
        : resolveClassicDrumProgram({
          pattern: p.drumPattern,
          stepDurationSec,
          drumLevel: p.drumVolume,
          kit: p.drumKit,
          drumStyle: style,
          laneKitOverrides,
        });

      const noiseTable = createDrumNoiseTableData(ctx.sampleRate, mulberry32(0xb5d12a));
      const bank = await compileResolvedDrumProgramPcmBank(sourceProgram, { sampleRate: ctx.sampleRate, noiseTable });
      if (cancelled) return;
      const program = prepareProtectedDrumProgram(sourceProgram, bank, { revision, sampleRate: ctx.sampleRate, noiseTable });
      await ensureProcessorModule(ctx);
      if (cancelled) return;

      ensureFinalMixBusRuntime(ctx, args.liveMasterBusRuntimeRefs);
      const destination = mode === 'master'
        ? ensureDrumMixBusRuntime(ctx, args.liveMasterBusRuntimeRefs)
        : args.liveMasterBusRuntimeRefs.finalOutputTrimRef.current;
      if (!destination) throw new Error('B5 direct output trim unavailable after final mix initialization');

      const cycleSec = program.cycleFrames / ctx.sampleRate;
      const minStartSec = ctx.currentTime + Math.max(0.12, stepDurationSec * 2);
      const startAtSec = Math.ceil(minStartSec / cycleSec) * cycleSec;
      const startAtFrame = Math.round(startAtSec * ctx.sampleRate);

      node = new AudioWorkletNode(ctx, PROCESSOR_NAME, {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [2],
        processorOptions: { program, maxVoices: 64, startAtFrame },
      });
      outputGain = ctx.createGain();
      outputGain.gain.value = 1;
      nodeToGainConnection = connectAudioGraphNode(node, outputGain, { label: 'bdrum-b5:worklet->diagnostic-gain', subsystem: 'diagnostics' });
      outputConnection = connectAudioGraphNode(outputGain, destination, {
        label: mode === 'master' ? 'bdrum-b5:diagnostic-gain->rhythm-master' : 'bdrum-b5:diagnostic-gain->final-output-trim',
        subsystem: 'diagnostics',
      });
      node.port.onmessage = (event: MessageEvent) => {
        if (cancelled || !event.data) return;
        if (event.data.kind === 'started') {
          ownsBeatRef.current = true;
          setStatus('running');
          setMessage(`running at context frame ${event.data.startAtFrame}`);
        } else if (event.data.kind === 'start-rejected') {
          ownsBeatRef.current = false;
          setStatus('error');
          setMessage('worklet rejected prepared program');
        }
      };
      setStatus('armed');
      setMessage(`armed for next cycle boundary @ ${startAtSec.toFixed(3)}s`);
    };

    void run().catch((error) => {
      if (cancelled) return;
      ownsBeatRef.current = false;
      setStatus('error');
      setMessage(error instanceof Error ? error.message : String(error));
    });

    return () => {
      cancelled = true;
      ownsBeatRef.current = false;
      try { node?.disconnect(); } catch {}
      try { outputGain?.disconnect(); } catch {}
      nodeToGainConnection?.markReleased('bdrum-b5-cleanup');
      outputConnection?.markReleased('bdrum-b5-cleanup');
      if (node) node.port.onmessage = null;
    };
  }, [
    mode,
    args.audioCtx,
    args.nexusActive,
    args.selectedExportedDrumConfig,
    args.liveMasterBusRuntimeRefs,
    p.drumActive,
    p.drumConfigMode,
    p.drumPattern,
    p.drumKit,
    p.drumLaneKits,
    p.drumVolume,
    p.drumEdge,
    p.drumSoftness,
    p.drumAir,
    p.drumSnap,
    p.grooveSwing,
    p.quantizeBpm,
  ]);

  return { mode, status, ownsBeatRef, message };
}
