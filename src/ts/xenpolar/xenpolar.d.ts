/* Ambient declarations for the XenPolar / Xensonar Variante Room chunk (js-020d-xen-room-xenpolar). */

import type { XENPOLAR_CONTRACTS_API } from './xenpolarContracts';

declare global {
  interface Window {
    __XenPolarContracts?: typeof XENPOLAR_CONTRACTS_API;
    __xenVariante?: { XenpolarRoom: unknown };
    __xenMultitrackBridge?: {
      getLiveAudioContext?: () => AudioContext | null;
      getMasterInputNode?: () => AudioNode | null;
    };
  }
}

export {};
