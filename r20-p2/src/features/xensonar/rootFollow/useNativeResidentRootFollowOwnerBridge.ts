import { useEffect, useRef, type MutableRefObject } from 'react';
import type { NativeOwnerClient } from '../implant/xnc/xncClient';
import { describeNativeRflAssetProgramKey, ensureNativeRflAsset } from '../implant/xnc/nativeRflAssetHandoff';
import {
  registerNativeRootFollowResidentStateBridge,
  type NativeRootFollowResidentStateRequest,
  type NativeRootFollowMaterialWindowResult,
} from './nativeRootFollowMaterialBridge';

function enabledFromLocation(): boolean {
  if (typeof window === 'undefined') return false;
  try { return new URLSearchParams(window.location.search).get('xncRfl') === '1'; }
  catch { return false; }
}

/**
 * 400.9 resident-RFL audition.
 *
 * The native daemon is started with --rfl-wav pointing at the selected UI loop. After resident
 * ownership is confirmed the browser submits only compact latest state: source phase, pitch ratio,
 * gain and future lead. Fragment/impulse-raster modes remain Browser-owned until their full program
 * semantics exist in the resident renderer.
 */
export function useNativeResidentRootFollowOwnerBridge(
  ownerRef: MutableRefObject<NativeOwnerClient | null>,
): { enabled: boolean } {
  const enabled = useRef(enabledFromLocation()).current;
  const generationRef = useRef(1);
  const activeBufferRef = useRef<AudioBuffer | null>(null);
  const activeProgramKeyRef = useRef<string | null>(null);
  const handoffReadyProgramKeyRef = useRef<string | null>(null);
  const handoffPendingProgramKeyRef = useRef<string | null>(null);
  const lastSourceFrameRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;

    const submitResidentState = async (
      request: NativeRootFollowResidentStateRequest,
    ): Promise<NativeRootFollowMaterialWindowResult> => {
      const owner = ownerRef.current;
      if (!owner || owner.state !== 'open') return { owned: false, reason: 'xnc-rfl-owner-not-open' };

      const program = {
        loopStartSec: request.loopStartSec,
        loopEndSec: request.loopEndSec,
        desiredLoopDurationSec: request.desiredLoopDurationSec,
      };
      const programKey = describeNativeRflAssetProgramKey(request.buffer, program);
      const residentProgramChanged = activeBufferRef.current !== null && (
        activeBufferRef.current !== request.buffer || activeProgramKeyRef.current !== programKey
      );
      if (residentProgramChanged) {
        owner.rflControl({ generation: generationRef.current, sourceFrame: lastSourceFrameRef.current, playbackRate: 1, gain: 0, leadSec: 0, gate: false });
        activeBufferRef.current = null;
        activeProgramKeyRef.current = null;
        handoffReadyProgramKeyRef.current = null;
      }

      // Never trust a pre-existing rflOwned diagnostic as proof that THIS browser session's
      // selected UI loop/program is resident. Ownership is eligible only after the exact
      // programKey has completed its cold asset handoff and the restarted owner reports RFL.
      if (handoffReadyProgramKeyRef.current !== programKey) {
        if (handoffPendingProgramKeyRef.current !== programKey) {
          handoffPendingProgramKeyRef.current = programKey;
          owner.lastDiagnostic = null;
          void ensureNativeRflAsset(request.buffer, program).then((ok) => {
            if (handoffPendingProgramKeyRef.current !== programKey) return;
            handoffPendingProgramKeyRef.current = null;
            if (ok) handoffReadyProgramKeyRef.current = programKey;
          });
        }
        return { owned: false, reason: residentProgramChanged ? 'xnc-rfl-asset-reload-pending' : 'xnc-rfl-asset-handoff-pending' };
      }

      if (!owner.lastDiagnostic?.rflOwned) {
        return { owned: false, reason: 'xnc-rfl-owner-confirmation-pending' };
      }
      if (activeBufferRef.current !== request.buffer || activeProgramKeyRef.current !== programKey) {
        activeBufferRef.current = request.buffer;
        activeProgramKeyRef.current = programKey;
        generationRef.current = generationRef.current >= 0x3ffffffe ? 1 : generationRef.current + 1;
      }

      const sourceDurationSec = Math.max(0.01, request.loopEndSec - request.loopStartSec);
      const relativeSourceSec = ((request.sourceOffsetSec - request.loopStartSec) % sourceDurationSec + sourceDurationSec) % sourceDurationSec;
      const residentFrames48k = Math.max(1, Math.round(sourceDurationSec * 48000));
      const sourceFrame = Math.max(0, Math.min(residentFrames48k - 1, Math.round(relativeSourceSec * 48000)));
      const gain = Math.max(0, Math.min(0.18, request.volume * 0.075));
      const ok = owner.rflControl({
        generation: generationRef.current,
        sourceFrame,
        playbackRate: Math.max(0.125, Math.min(8, request.playbackRate)),
        gain,
        leadSec: Math.max(0, Math.min(0.5, request.leadSec)),
        gate: true,
        eventTimeStamp: request.requestedAtMs,
      });
      if (!ok) return { owned: false, reason: 'xnc-rfl-control-not-admitted' };
      lastSourceFrameRef.current = sourceFrame;
      return { owned: true, reason: 'xnc-resident-rfl-owned-direct-state' };
    };

    const stop = () => {
      const owner = ownerRef.current;
      if (!owner || owner.state !== 'open' || !owner.lastDiagnostic?.rflOwned) return;
      owner.rflControl({
        generation: generationRef.current,
        sourceFrame: lastSourceFrameRef.current,
        playbackRate: 1,
        gain: 0,
        leadSec: 0,
        gate: false,
      });
    };

    registerNativeRootFollowResidentStateBridge(submitResidentState, stop);
    return () => {
      stop();
      registerNativeRootFollowResidentStateBridge(null, null);
      activeBufferRef.current = null;
      activeProgramKeyRef.current = null;
      handoffReadyProgramKeyRef.current = null;
      handoffPendingProgramKeyRef.current = null;
    };
  }, [enabled, ownerRef]);

  return { enabled };
}
