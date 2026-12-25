import { useCallback, useEffect, useRef, useState } from 'react';
import type { AudioSourceAsset } from '../audio/AudioImporterTypes';
import type { DonorProofSelection } from '../components/harmonizerPanel/DonorProofStrip';
import { computeLoopDurationSec, useStore } from '../state/store';
import { donorHearingRuntime, useDonorHearingRuntime } from './donorHearingRuntime';
import { playSelectedDonorHearing, playSelectedDonorProof, type DonorProofKind } from './donorHearingPlayback';
import { donorProjectionUsesBodyV3 } from './donorProjection';
import type { DonorRegisterPolicy } from '../donorV3/donorBodyModel';
import type { DonorRenderMethod } from '../donorHybrid/donorHybridModel';

export function useSpectralForgeDonorWorkspace() {
  const donorState = useDonorHearingRuntime();
  const donorReady = !!donorState.source && !!donorState.model;
  const donorPhase: 'idle' | 'rendering' | 'playing' | 'error' =
    donorState.phase === 'rendering' || donorState.phase === 'playing' || donorState.phase === 'error'
      ? donorState.phase
      : 'idle';
  const donorError = donorState.error;
  const extractionGeneration = useRef(0);
  const [donorProofActive, setDonorProofActive] = useState<DonorProofSelection | null>(null);

  const stopDonorAudition = () => donorHearingRuntime.stop();

  useEffect(() => () => {
    extractionGeneration.current++;
    donorHearingRuntime.stop();
  }, []);

  const handleDonorInputChange = useCallback((source: AudioSourceAsset | null, startSec: number, durationSec: number) => {
    const generation = donorHearingRuntime.getSnapshot().generation;
    donorHearingRuntime.invalidateInput(source, startSec, durationSec);
    if (donorHearingRuntime.getSnapshot().generation !== generation) extractionGeneration.current++;
  }, []);

  const handleDonorPreview = async () => {
    const state = donorHearingRuntime.getSnapshot();
    if (state.phase === 'rendering' || state.phase === 'playing') {
      donorHearingRuntime.stop();
      setDonorProofActive(null);
      return;
    }
    if (!donorHearingRuntime.selectDonor()) return;
    const current = useStore.getState();
    current.setCarrierDonorV2DonorUseMode('timbre_projection');
    const duration = computeLoopDurationSec(current.materialExport.bars, current.materialExport.bpm);
    setDonorProofActive('carrier');
    try {
      await playSelectedDonorHearing(current.spectralData, duration, {
        loopPreview: current.materialExport.loopPreview,
        onEnd: () => setDonorProofActive(null),
      });
    } catch {
      setDonorProofActive(null);
      // Runtime publishes the actionable error next to both hearing controls.
    }
  };

  const handleDonorProof = async (kind: DonorProofSelection) => {
    const state = donorHearingRuntime.getSnapshot();
    if (state.phase === 'rendering' || state.phase === 'playing') {
      donorHearingRuntime.stop();
      setDonorProofActive(null);
      if (donorProofActive === kind) return;
    }
    if (kind === 'carrier') {
      await handleDonorPreview();
      return;
    }
    if (!donorHearingRuntime.selectDonor()) return;
    useStore.getState().setCarrierDonorV2DonorUseMode('timbre_projection');
    setDonorProofActive(kind);
    try {
      const started = await playSelectedDonorProof(kind as DonorProofKind, () => setDonorProofActive(null));
      if (!started) setDonorProofActive(null);
    } catch {
      setDonorProofActive(null);
    }
  };

  const selectOtherHearing = () => {
    setDonorProofActive(null);
    donorHearingRuntime.selectCarrier();
  };
  const handleDonorRegisterPolicy = (policy: DonorRegisterPolicy) => {
    setDonorProofActive(null);
    donorHearingRuntime.setRegisterPolicy(policy);
  };
  const handleDonorRenderMethod = (method: DonorRenderMethod) => {
    setDonorProofActive(null);
    donorHearingRuntime.setRenderMethod(method);
  };

  return {
    donorState,
    donorReady,
    donorPhase,
    donorError,
    extractionGeneration,
    donorProofActive,
    stopDonorAudition,
    handleDonorInputChange,
    handleDonorPreview,
    handleDonorProof,
    selectOtherHearing,
    donorRegisterPolicy: donorState.model?.bodyV3?.registerPolicy ?? 'resonance',
    donorRegisterAvailable: !!donorState.model && (donorState.model.renderMethod === 'hybrid' ? donorState.model.hybrid?.kind === 'periodic' : donorProjectionUsesBodyV3(donorState.model)),
    handleDonorRegisterPolicy,
    donorRenderMethod: donorState.model?.renderMethod ?? 'spectral',
    donorHybridAvailable: !!donorState.model?.hybrid,
    handleDonorRenderMethod,
  };
}
