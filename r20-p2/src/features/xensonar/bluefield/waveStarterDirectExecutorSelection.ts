import type { BrowserWaveStarterImplantState } from '../browserImplant/useBrowserWaveStarterImplant';
import type { NativeWaveStarterPilotState } from '../audio/useNativeWaveStarterPilot';
import type { NativeState } from '../implant/xnc/xncClient';
import type { XrgState } from '../implant/xrg/xrgGovernor';

export type WaveStarterNormalDirectExecutor =
  | 'native-owner'
  | 'xrg'
  | 'browser-c11'
  | 'native-pilot'
  | 'legacy';

export type WaveStarterDirectExecutorSelectionInput = {
  preferred: WaveStarterNormalDirectExecutor;
  nativeOwnerState: NativeState | 'disabled';
  xrgState: XrgState | 'disabled';
  browserEnabled: boolean;
  browserState: BrowserWaveStarterImplantState;
  browserOwnsLane: boolean;
  nativePilotEnabled: boolean;
  nativePilotState: NativeWaveStarterPilotState;
  nativePilotOwnsLane: boolean;
};

/**
 * Product default: Browser C11 owns the normal Direct synth render class.
 * Alternative Direct executors are lab-only and require an explicit URL choice.
 * This preference is read once per App lifecycle; it is never re-decided per hit.
 */
export function readWaveStarterNormalDirectExecutorPreference(): WaveStarterNormalDirectExecutor {
  if (typeof window === 'undefined') return 'browser-c11';
  try {
    const query = new URLSearchParams(window.location.search);
    const explicit = query.get('waveDirectOwner');
    if (explicit === 'legacy') return 'legacy';
    if (explicit === 'xnc') return 'native-owner';
    if (explicit === 'xrg') return 'xrg';
    if (explicit === 'native-pilot') return 'native-pilot';
    if (explicit === 'c11') return 'browser-c11';
    // Preserve the old explicit Native-pilot audition switch as a lab alias.
    if (query.get('nativeWaveStarter') === '1') return 'native-pilot';
    if (query.get('browserWaveStarter') === '0') return 'legacy';
  } catch { /* use product default */ }
  return 'browser-c11';
}

/**
 * Resolve availability for the already-selected normal Direct executor.
 * No alternate backend is consulted here. Before first ownership, an unavailable
 * selected backend lets Legacy carry the class; once C11/Native Pilot has owned
 * the lane, terminal/fault ownership remains sticky to prevent same-session replay.
 */
export function resolveWaveStarterNormalDirectExecutor(
  input: WaveStarterDirectExecutorSelectionInput,
): WaveStarterNormalDirectExecutor {
  switch (input.preferred) {
    case 'native-owner':
      return input.nativeOwnerState === 'open' ? 'native-owner' : 'legacy';
    case 'xrg':
      return input.xrgState === 'engaged' ? 'xrg' : 'legacy';
    case 'browser-c11':
      return input.browserEnabled && (input.browserState === 'ready' || input.browserOwnsLane)
        ? 'browser-c11'
        : 'legacy';
    case 'native-pilot':
      return input.nativePilotEnabled && (input.nativePilotState === 'ready' || input.nativePilotOwnsLane)
        ? 'native-pilot'
        : 'legacy';
    case 'legacy':
    default:
      return 'legacy';
  }
}
