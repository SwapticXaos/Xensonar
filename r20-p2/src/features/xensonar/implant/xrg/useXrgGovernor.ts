import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { LiveMasteringSystem } from '../../../resonance/liveMastering';
import manifest from '../../audio/waveStarterSynthPresetManifest.json';
import { XrgGovernor, type RoleIngressJunction, type XrgState } from './xrgGovernor';
import { compileXrgPresets, PLAYER_PRESET_IDS, type XrgManifest } from './xrgPresets';

function xrgEnabledFromLocation(): boolean {
  if (typeof window === 'undefined') return false;
  try { return new URLSearchParams(window.location.search).get('xrg') !== '0'; }
  catch { return true; }
}

const compiledPresets = compileXrgPresets(
  manifest as unknown as XrgManifest,
  PLAYER_PRESET_IDS,
);

/**
 * One XRG governor per AudioContext. It only owns the role-ingress splice and
 * immediate keyboard synth attacks. React is lifecycle/control plane only.
 */
export function useXrgGovernor(args: {
  audioCtx: AudioContext | null;
  liveMasteringRef: MutableRefObject<LiveMasteringSystem | null>;
  enabled?: boolean;
}) {
  const locationEnabled = useRef(xrgEnabledFromLocation()).current;
  const enabled = locationEnabled && args.enabled !== false;
  const govRef = useRef<XrgGovernor | null>(null);
  const [state, setState] = useState<XrgState>('idle');

  useEffect(() => {
    const ctx = args.audioCtx;
    if (!enabled || !ctx) return;
    const abort = new AbortController();
    let started = false;
    let timer: number | null = null;
    const stopAttemptTimer = () => {
      if (timer === null) return;
      window.clearInterval(timer);
      timer = null;
    };
    const attempt = async () => {
      let created: XrgGovernor | null = null;
      const lm = args.liveMasteringRef.current;
      if (!lm || started || abort.signal.aborted) return;
      const complete = (['main', 'drone', 'rhythm', 'space'] as const).every((role) =>
        lm.inputs[role] && lm.splices[role] && lm.analyzers[role]);
      if (!complete) return;
      started = true;
      try {
        const gov = await XrgGovernor.create(ctx, {
          presets: compiledPresets,
          signal: abort.signal,
        });
        created = gov;
        if (abort.signal.aborted) {
          gov.dispose();
          return;
        }
        govRef.current = gov;
        gov.onStateChange = (nextState) => setState(nextState);
        const junction: RoleIngressJunction = {
          inputs: lm.inputs as RoleIngressJunction['inputs'],
          splices: lm.splices as RoleIngressJunction['splices'],
          analyzers: lm.analyzers as RoleIngressJunction['analyzers'],
        };
        await gov.engage(junction);
        setState(gov.state);
        stopAttemptTimer();
        if (typeof window !== 'undefined') {
          (window as typeof window & { __XENSONAR_XRG__?: XrgGovernor }).__XENSONAR_XRG__ = gov;
        }
      } catch (error) {
        console.warn('[xrg] not engaged; 400.3 path stays active', error);
        govRef.current = null;
        if (created) created.onStateChange = null;
        created?.dispose();
        setState('idle');
        started = false;
      }
    };

    timer = window.setInterval(() => { void attempt(); }, 100);
    void attempt();
    return () => {
      abort.abort();
      stopAttemptTimer();
      const gov = govRef.current;
      govRef.current = null;
      if (gov) gov.onStateChange = null;
      setState('idle');
      if (typeof window !== 'undefined') {
        delete (window as typeof window & { __XENSONAR_XRG__?: XrgGovernor }).__XENSONAR_XRG__;
      }
      if (gov) void gov.shutdown();
    };
  }, [args.audioCtx, args.liveMasteringRef, enabled]);

  return { governorRef: govRef, state: enabled ? state : 'disabled' as const } as const;
}
