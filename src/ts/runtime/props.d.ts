/* The names that mean the same thing in every part of the app. Zero runtime bytes.

   A component or helper gets its state as one object of properties. Which of these shared states it takes is said by
   `Props<'nexusRefs' | 'nParamsUI'>`; whatever else it takes belongs to it alone and stays free. */

import type { Ref } from './react';
import type { LiveGraphRef, LiveParams } from '../live/liveState';
import type { LoopComposer, MutateLoopComposer } from '../melodic/composer';
import type { ForgeWorkspaceActions, MaterialExport, SourceAsset, SpectralGrid } from '../forge/forgeWorkspace';
import type { NodalInstrument } from '../nodal/instrument';

export interface SharedState {
  /* Live Room */
  /** What the player has set: the copy the audio code reads. */
  nexusParamsRef: Ref<LiveParams>;
  /** The same values as React draws them. */
  nParamsUI: LiveParams;
  /** The only way to change them. */
  updateNParams: (patch: Partial<LiveParams>) => void;
  /** What is sounding. */
  nexusRefs: LiveGraphRef;

  /* Melodic Loop */
  loopComposer: LoopComposer;
  mutateLoopComposer: MutateLoopComposer;
  onMutateLoopComposer: MutateLoopComposer;

  /* Spectral Forge */
  materialExport: MaterialExport;
  updateMaterialExport: ForgeWorkspaceActions['updateMaterialExport'];
  spectralData: SpectralGrid;
  sourceAsset: SourceAsset | null;

  /* Nodal */
  nodalInstrument: NodalInstrument;
}

export type Props<Shared extends keyof SharedState> = Pick<SharedState, Shared> & { [own: string]: any };
