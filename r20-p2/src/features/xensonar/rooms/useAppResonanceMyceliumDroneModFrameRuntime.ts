import { useEffect, type MutableRefObject } from "react";
import { createEmptyMyceliumSnapshot, type MyceliumSnapshot } from "../../topology/myceliumSnapshot";
import { deriveDroneMyceliumMod, type DroneMyceliumMod } from "../../resonance/myceliumInterpreters";

const EMPTY_DRONE_MYCELIUM_MOD = deriveDroneMyceliumMod(createEmptyMyceliumSnapshot(), 0);
const NEUTRAL_DRONE_MYCELIUM_MOD: DroneMyceliumMod = {
  ...EMPTY_DRONE_MYCELIUM_MOD,
  // `deriveDroneMyceliumMod(..., 0)` intentionally retains a small formant wet floor.
  // That is useful inside the interpreter, but Myzel OFF must be acoustically neutral.
  formantWet: 0,
};

export type AppResonanceMyceliumDroneModFrameRuntimeArgs = {
  /** Myzel on/off. While false this hook owns no RAF. */
  enabled: boolean;
  myceliumSnapshotRef: MutableRefObject<MyceliumSnapshot>;
  myceliumDroneAmountRef: MutableRefObject<number>;
  myceliumDroneModRef: MutableRefObject<DroneMyceliumMod>;
};

export function useAppResonanceMyceliumDroneModFrameRuntime(
  args: AppResonanceMyceliumDroneModFrameRuntimeArgs,
) {
  const {
    enabled,
    myceliumSnapshotRef,
    myceliumDroneAmountRef,
    myceliumDroneModRef,
  } = args;

  useEffect(() => {
    if (!enabled) {
      // Zero-Cost-OFF: Myzel is asleep, so the drone modulation is parked once at
      // its neutral value (the same "empty snapshot" neutral that the housekeeping
      // boundary uses for the Myzel layer mod) and no per-frame clock is owned.
      myceliumDroneModRef.current = NEUTRAL_DRONE_MYCELIUM_MOD;
      return;
    }
    let raf = 0;
    const tick = () => {
      myceliumDroneModRef.current = deriveDroneMyceliumMod(
        myceliumSnapshotRef.current,
        myceliumDroneAmountRef.current,
      );
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled]);
}
