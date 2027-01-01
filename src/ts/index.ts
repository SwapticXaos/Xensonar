/* Runde 5: Unified Typed Entry Barrel for XenSonar's main-bundle TypeScript Core (__XenCore).
 * Every main-bundle TS module listed in source-manifest.json (`js-010-main-bundle`) is exported
 * here so TypeScript (`tsconfig.runtime.json`) validates the complete cross-module graph and
 * esbuild compiles all modules into a single tree-shaken `__XenCore` subbundle.
 * Lazy room contract chunks (`waveContracts`, `psylabContracts`, `xenpolarContracts`) remain
 * in their respective deferred room sections so startup cost stays minimal. */

export * as numeric from './core/numeric';
export * as units from './core/units';
export * as roomBus from './runtime/roomBus';
export * as coreContracts from './runtime/coreContracts';
export * as versionedStore from './runtime/versionedStore';
export * as forgeContracts from './forge/forgeContracts';
export * as forgeStateReducers from './forge/forgeStateReducers';
export * as carrierOutputRouting from './forge/carrierOutputRouting';
export * as spektralSynthese from './forge/spektralSynthese';
export * as donorTimbreAtlas from './forge/donorTimbreAtlas';
export * as carrierNoteProjection from './forge/carrierNoteProjection';
export * as spectralForgeCanvas from './forge/spectralForgeCanvas';
export * as melodicContracts from './melodic/melodicContracts';
export * as melodicRenderCacheMath from './melodic/melodicRenderCacheMath';
export * as melodicTimelineAndPitchMath from './melodic/melodicTimelineAndPitchMath';
export * as audioPressureMap from './runtime/audioPressureMap';
export * as localFieldCurves from './runtime/localFieldCurves';
export * as melodicSampleMath from './runtime/melodicSampleMath';
export * as performanceProfiles from './runtime/performanceProfiles';
export * as residentGain from './runtime/residentGain';
export * as voiceAdmission from './runtime/voiceAdmission';
export * as workspacePackageCodec from './runtime/workspacePackageCodec';
export * as sharedSoundCatalog from './runtime/sharedSoundCatalog';
export * as lifecycleRegistries from './runtime/lifecycleRegistries';
export * as rootFollowCrisisPolicy from './runtime/rootFollowCrisisPolicy';
export * as rootFollowMaterial from './runtime/rootFollowMaterial';
export * as rootFollowRaster from './runtime/rootFollowRaster';
export * as waveStarterGradientShape from './runtime/waveStarterGradientShape';
export * as harmonicXploreLens from './runtime/harmonicXploreLens';
export * as melodicLoopDomain from './runtime/melodicLoopDomain';
export * as melodicPhraseBuilders from './runtime/melodicPhraseBuilders';
export * as resonanceBody from './runtime/resonanceBody';
export * as myceliumVoices from './runtime/myceliumVoices';
export * as particleTraffic from './runtime/particleTraffic';
export * as particleSound from './runtime/particleSound';
export * as spectralGridRaster from './runtime/spectralGridRaster';
export * as spectralStampLibrary from './runtime/spectralStampLibrary';
export * as carrierBodyProfiles from './runtime/carrierBodyProfiles';
export * as spectralArchiveCodec from './runtime/spectralArchiveCodec';
export * as melodicWorkspaceArchive from './runtime/melodicWorkspaceArchive';
export * as grainSyncAndDiagnostics from './runtime/grainSyncAndDiagnostics';
export * as drumEqAndBeatLibrary from './runtime/drumEqAndBeatLibrary';
export * as rflBankAndMaterialSelection from './runtime/rflBankAndMaterialSelection';
export * as drumEqFilterAndBeatMath from './audio/drumEqFilterAndBeatMath';
export * as materialLibraryAndRflMath from './audio/materialLibraryAndRflMath';
export * as microtonalGridResolver from './runtime/microtonalGridResolver';
export * as fxCurvesAndAudioTaps from './runtime/fxCurvesAndAudioTaps';
export * as room3ResidentExcitation from './runtime/room3ResidentExcitation';
export * as room3TopologyEngine from './runtime/room3TopologyEngine';
export * as asyncSampleOwnership from './runtime/asyncSampleOwnership';
export * as particleTonePlanner from './runtime/particleTonePlanner';
export * as worldV1Storage from './runtime/worldV1Storage';
export * as roomRegistryAndWorlds from './runtime/roomRegistryAndWorlds';
export * as capabilityRegistry from './runtime/capabilityRegistry';
export * as nodalContracts from './nodal/nodalContracts';
export * as nodalDeviceMatrix from './nodal/nodalDeviceMatrix';
export * as nodalModulationMatrix from './nodal/nodalModulationMatrix';
export * as residentNodeTuning from './nodal/residentNodeTuning';
export * as granularBridgeMath from './runtime/granularBridgeMath';
export * as bassDawTools from './bass/bassDawTools';
export * as liveRoomContracts from './live/liveRoomContracts';
export * as drumGridAndEqViewMath from './live/drumGridAndEqViewMath';
export * as drumRackAndEchoMath from './live/drumRackAndEchoMath';
export * as fieldAgentPhysics from './live/fieldAgentPhysics';
export * as workspaceAndTransport from './live/workspaceAndTransport';
export * as drumBodyCompiler from './live/drumBodyCompiler';
export * as rhythmStepPlanner from './live/rhythmStepPlanner';
export * as waveStarterAttackMath from './live/waveStarterAttackMath';
export * as quickAccessAndNudgeMath from './live/quickAccessAndNudgeMath';
export * as multitrackContracts from './multitrack/multitrackContracts';
