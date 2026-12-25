import { useEffect, useRef } from "react";
import { ensureRefactorTopologyLegacyAudio, updateRefactorTopologyLegacyAudio } from "../../resonance/refactorTopologyLegacyAudio";
import type { Room3NodeDeviceAndLegacyAudioRuntimeBoundaryArgs } from "./room3NodeDeviceLegacyAudioRuntimeTypes";

export function useRoom3LegacyTopologyAudioFrameRuntime(args: Room3NodeDeviceAndLegacyAudioRuntimeBoundaryArgs) {
  const {
    audioCtx,
    myzelEnabled,
    myzelTopologyMode,
    myzelTopologyModeRef,
    nParamsUI,
    getInterpreterMyzelBaseHz,
    getLiveMasterBus,
    refs,
    policies,
  } = args;

  // These are access functions, not lifecycle identity. Keeping their latest implementation in refs
  // prevents unrelated App renders from tearing down/restarting the audio-frame owner.
  const getInterpreterMyzelBaseHzRef = useRef(getInterpreterMyzelBaseHz);
  const getLiveMasterBusRef = useRef(getLiveMasterBus);
  const couplingPolicyRef = useRef(policies.isInstallationResidentBallCouplingActive);
  getInterpreterMyzelBaseHzRef.current = getInterpreterMyzelBaseHz;
  getLiveMasterBusRef.current = getLiveMasterBus;
  couplingPolicyRef.current = policies.isInstallationResidentBallCouplingActive;

  useEffect(() => {
    if (!audioCtx) return;

    const destination = getLiveMasterBusRef.current(audioCtx, "space");
    ensureRefactorTopologyLegacyAudio(audioCtx, refs.myzelLegacyAudioRef.current, destination);

    const update = (enabled: boolean) => {
      updateRefactorTopologyLegacyAudio(audioCtx, refs.myzelLegacyAudioRef.current, {
        enabled,
        mode: myzelTopologyModeRef.current ?? myzelTopologyMode,
        couplingEnabled: couplingPolicyRef.current(
          refs.installationSharedFieldActiveRef.current,
          refs.installationFieldConfigRef.current,
        ),
        rootHz: nParamsUI.bassRootMode === "fixed" ? nParamsUI.bassRootHz : getInterpreterMyzelBaseHzRef.current(),
        snapshot: refs.myceliumSnapshotRef.current,
        mix: refs.myzelInstallationMixRef.current,
      });
    };

    // C07 Zero-Cost-OFF: keep the already-warm graph resident, park it once, and do not own a
    // display-frame clock while this legacy topology is musically inactive.
    if (!myzelEnabled || myzelTopologyMode !== "installation") {
      update(false);
      return;
    }

    let raf = 0;
    const tick = () => {
      update(true);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [
    audioCtx,
    myzelEnabled,
    myzelTopologyMode,
    myzelTopologyModeRef,
    nParamsUI.bassRootMode,
    nParamsUI.bassRootHz,
  ]);
}
