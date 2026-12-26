# XenSonar — Semantic Capability Map (Phase I)

> **Epistemic Status Legend**
> - **[VERIFIED]** — Confirmed directly in current source code with exact file path, line number, and symbol.
> - **[PLAUSIBLE / UNVERIFIED]** — Present in the repository (e.g. pre-bundled room chunk or indirect reference), but internal action surface has not been fully traced.
> - **[PROPOSED INTERFACE]** — Future AI-agent harness surface suggested by this mapping. **Not currently implemented.**

---

## 1. Architectural Reality & Execution Topology

XenSonar is a single-file, offline-capable microtonal Web Audio studio compiled from `source-manifest.json` (129 sections, 548 source files) into `index.html`. Its operational architecture has **four distinct addressability tiers** that govern what an external AI agent can invoke today versus what requires thin adapters or UI decoupling:

| Tier | Addressability Class | What Lives Here | Current Agent Reachability |
| :--- | :--- | :--- | :--- |
| **Tier 1** | `directly_callable_global` | Frozen APIs explicitly attached to `globalThis` / `window` (`__XenLiveGrid`, `__XenWaveCoreW01`, `__XenWaveDSPW01`, `__XenWaveRepairDSP`, `__XenWaveStructureDSP`, `__XenDonorAccess`, `__XenDonorLibrary`, `createRichTransferDSP`, `XenSonarNodalBackend`, `__XenMultitrackInbox`, `__XenMultitrackRoundTrip`, `__XenStemRecorder`, `__XenPackageStation4`, `__XenMixingDesk`, `__XenBassDuck`, `XenSonarEQ`, `__XenLazyLoader`, `__XenRoomBus`, `__XenWav`, `__XenFlacEncode`). | **Ready now** in a browser runtime (subject to Web Audio user-gesture unlock for real-time sound). |
| **Tier 2** | `directly_callable_bundle_scope` | Pure TypeScript domain engines (`src/ts/**`, compiled into `__XenCore` / `__XenTs_*`) and clean JS controllers inside the `js-010-main-bundle` lexical scope (`__XenMainRoomSessionBridge`, `__XenLiveTempo`, `__mlSharedDrumMachine`, `__XenBassGrid`, `__registerDurableMaterial`, `pe` Forge Zustand store, `oze`/`Pze`/`gze`/`cS`, `__xenScalaImport`, `__XenMetaSessions`) plus lazy room exports (`PsyEngine`, `LiveHost`, `fxRender`, `songStructure`). | **Requires thin adapter** — logic is already decoupled from DOM, just not exposed on `globalThis`. |
| **Tier 3** | `event_driven_bus` | 49 `CustomEvent` channels (`xensonar:*`) plus the TTL-mailbox `__XenRoomBus` bridging lazily mounted rooms (e.g. `xensonar:multitrack-inbox`, `xensonar:forge:apply-library-donor`, `xensonar:open-canonical-melodic-loop`). | **Partially reachable** via `window.dispatchEvent` / `__XenRoomBus.deliver`, though payload schemas vary and receivers may need the target room mounted. |
| **Tier 4** | `ui_bound_only` | Capabilities whose operational controllers live inside React component closures, hooks, or canvas pointer handlers (Live Room note/ripple firing, `useRootFollowLoop`, `useMasterRecorder`, Spectral Paint brush strokes, Melodic Loop piano-roll editing, Multitrack timeline/mixdown UI, Dual Donor A+B Workbench). | **Requires UI decoupling** (or DOM/synthetic-event automation) to become reliably agent-addressable. |

**Critical cross-cutting rule (`CLAUDE.md`):** XenSonar never assumes 12-EDO globally (non-octave periods such as Bohlen–Pierce `3/1` are first-class), and **"Taktometer"** is an intentional proper noun that must remain untranslated across English documentation and UI.

---

## 2. Domain-by-Domain Capability Architecture

### 2.1 Live Room & Instrumentation (Room I)

| Capability ID | Status | Addressability | Core Entry Points | Musical / Functional Role |
| :--- | :--- | :--- | :--- | :--- |
| `live.room.session_bridge_capture_restore` | `[VERIFIED]` | `directly_callable_bundle_scope` | `src/mix/03_meta_menu__before_v2-session-store.js:30` (`__XenMainRoomSessionBridge`) | Captures/restores version-1 Main Room snapshots (`nParamsUI`, wave, EQ, pan, octaves, bass grid), exposes `liveClock()`, `startMuted()`, `enableMaterialTrack()`, `applyGridProfile()`. |
| `live.mix.pan_and_bass_duck` | `[VERIFIED]` | `directly_callable_global` | `src/mix/01_pan.js:266,319` (`__XenBassDuck`), `:183` (`__XenPan`) | Per-lane stereo panning (`material`, `rootFollow`, `bass`, `particle`, `wave`, `keyboard`, 32 pad slots) and kick-triggered bass ducking (`depth` `0..0.95`, `release` in seconds). |
| `live.mix.equalizer` | `[VERIFIED]` | `directly_callable_global` | `src/mix/01_pan.js:322` (`XenSonarEQ`), `src/quickrack/equalizer/eq-ui.js:425` (`__XenEqFlyout`) | Global EQ state capture/binding for Live Room instruments and QuickRack EQ flyout. |
| `live.mix.dj_mixing_desk` | `[VERIFIED]` | `directly_callable_global` | `src/ui/07b_dj_mix_stage_deck_and_api.js:1857-1885` (`__XenDjStage` / `__XenMixingDesk`) | Expands/collapses the Mixing Desk, exposes `roomBpm()`, captures/restores song-scoped deck mixes (`captureForSong`, `restoreFromSong`) cleanly halting active auto-fades/scene-morphs. |
| `live.playfield.performance_and_voices` | `[VERIFIED]` | `ui_bound_only` | `src/rhythm/04_workspace_and_transport.js:1204,1271` (`__XenKeyCheck`, `__XenLiveHolds`), `src/runtime/01_instrument_state.js:307` (`__xensonarParamWriteGate`), `src/mix/01b_synth_registry.js:7` (`__XenSynthRegistry`) | Real-time Keyboard (`1-0`, `Q-P`, 3rd row), Wave Starter ripples, directional sector waves (`Y/X/C/V`), Particle traffic, Drone overtones, and live expression/sustain holds. Currently read-only on globals; triggering is bound to React playfield/key handlers. |

---

### 2.2 Microtonal Tuning Systems

| Capability ID | Status | Addressability | Core Entry Points | Musical / Functional Role |
| :--- | :--- | :--- | :--- | :--- |
| `tuning.live_grid.inspect_and_set` | `[VERIFIED]` | `directly_callable_global` | `src/post-oct/038-xen-grid-modes.js:681,721` (`globalThis.__XenLiveGrid`) | Reads active grid (`tuning`, `mode`, `period`, step cents + 10-cent offsets, muted degrees) and live-updates `{ tuning, mode, rootHz }` across EDOs (`12/17/19/22/31`), Just Intonation, Bohlen–Pierce (`3/1`), Gamelan, Maqam, and custom scales. |
| `tuning.grid_resolver.pure_math` | `[VERIFIED]` | `directly_callable_bundle_scope` | `src/ts/runtime/microtonalGridResolver.ts:191,269,379` | Pure deterministic step resolution (explicit silence for muted degrees vs. 10-cent-shifted Hz), visible grid generation, unshifted-anchor keyboard windows, and period-aware snapping. |
| `tuning.scala.import_export` | `[VERIFIED]` | `directly_callable_bundle_scope` | `src/myzel/01c_scala_tuning_and_workbench.js:16,66,90,129` (`__xenScalaParse`, `__xenScalaImport`, `__xenScalaWrite`, `__xenScalaDownload`) | Parses `.scl` cents and ratio definitions, imports custom tunings into the tuning store, and serializes/downloads tunings back to `.scl`. |
| `tuning.user_modes.workbench` | `[VERIFIED]` | `directly_callable_bundle_scope` | `src/post-oct/038-xen-grid-modes.js:84,134` (`addUserMode`, `project`), `src/runtime/instrument/09a_drone_controls_and_master_recorder_rack.js:770` (`__XenOpenGridWorkbench`) | Creates, renames, deletes, and projects user-defined modes onto arbitrary microtonal step grids with cent-deviation readouts and custom AltGr/Ctrl cycle order. |

---

### 2.3 Root Follow Loop & Hold Engine

| Capability ID | Status | Addressability | Core Entry Points | Musical / Functional Role |
| :--- | :--- | :--- | :--- | :--- |
| `rfl.scheduler_and_direct_synthesis` | `[VERIFIED]` | `ui_bound_only` | `src/audio/03b_rfl_pattern_and_sample_playback.js:502` (`useRootFollowLoop`), `src/audio/rfl/03_nodal_direct.js:123` (`__XenRflNodalDirect`), `src/audio/rfl/04_entrophon_direct.js:149` (`__XenRflEntrophonDirect`), `src/post-oct/004-xen-xmem-root01-idb-owner.js:194` (`__XenRFLDirect01`) | Single pitch-following loop scheduler: plays audio materials granularly (resident AudioWorklet or `renderRflMaterial` window fallback) and Melodic Loops via direct synthesis (factory synths, live Nodal voices, per-note Entrophon rendering with 1-cent live retuning). |
| `rfl.hold_engine_and_thunder_patterns` | `[VERIFIED]` | `directly_callable_global` (lazy) | `src/runtime/instrument/09b_sample_clock_and_hold.js:82,671,2228` (`__XenHoldPatternMemory`, `__XenHoldPatternPlan`, `__XenHoldPlanRuntime`), `src/ui/09_hold_interval.js:10` (`__XenHoldInterval`) | Manages Thunder Mode arpeggio patterns (`16/24/27/32/64`/custom slots), Keyboard-Hold Pattern Plans (`xensonar-thunder-hold-pattern-plans-v1`), and the dual-card Backspace Hold Interval (default `[1200, -1200]` cents). |

---

### 2.4 Material Track (Materialspur)

| Capability ID | Status | Addressability | Core Entry Points | Musical / Functional Role |
| :--- | :--- | :--- | :--- | :--- |
| `material.library.register_and_validate` | `[VERIFIED]` | `directly_callable_bundle_scope` | `src/audio/materialPackage.js:82` (`validateMaterialPackage`), `src/audio/01b_material_library_and_rfl_bank.js:241,305` (`__registerDurableMaterial`, `__xenMaterialImportBatchP39`), `src/contracts/01_asset_contract.js:87` (`__XenDataContractsV1`) | Validates timing (`bpm > 0`, `bars 1..64`), audio Blob, and asset contracts, then durably registers materials into IndexedDB `xensonar-material-library` via per-ID serialized write queues. |
| `material.playback.parallel_runtime_and_lanes` | `[VERIFIED]` | `ui_bound_only` | `src/audio/01c_rfl_preview_and_parallel_runtime.js:370` (`__xenParallelMaterialRuntime`), `src/mix/03_quick_menu__before_eq-core.js:1192` (`__XEN_MATERIAL_PHASE_DIAGNOSTICS__`), `src/mix/03b_one_shot_assignments_and_worker.js:1730` (`__XEN_MATERIAL_PITCH_HQ__`) | Plays primary + secondary Material Track layers in parallel synchronized to `LiveTempoMap`, with HQ pitch shifting and phase/pitch diagnostics. |

---

### 2.5 Spectral Forge, Resynthesis & Melodic Loop (Room II)

| Capability ID | Status | Addressability | Core Entry Points | Musical / Functional Role |
| :--- | :--- | :--- | :--- | :--- |
| `forge.workspace.state_and_tools` | `[VERIFIED]` | `directly_callable_bundle_scope` | `src/app/forge/05_forge_state_and_analysis.js:388` (`pe`), `src/ts/forge/forgeStateReducers.ts`, `src/rooms/02f_lab_synthetic_forge_room.js:1704` (`__XenForgeBridgeReady`) | Zustand store and pure TS reducers for material export bars/segments/markers, brush/erase tool profiles (`morph -> hardBrush` fallback), stamp transforms, source assets, undo/redo, and viewport math. |
| `forge.stamp_library.builtin_and_custom` | `[VERIFIED]` | `directly_callable_global` | `src/ts/runtime/spectralStampLibrary.ts`, `src/app/forge/03_spectral_grid_and_archives.js:1635` (`__XenForgeStampLibrary`) | Declarative generator for all 56 built-in spectral stamps (`BUILTIN_SPECTRAL_STAMP_RECIPES`) plus IndexedDB custom stamp storage (`xensonar-spectral-forge-custom-stamps`). |
| `forge.carrier.projection_and_output_routing` | `[VERIFIED]` | `directly_callable_bundle_scope` | `src/ts/forge/carrierOutputRouting.ts`, `src/ts/forge/carrierNoteProjection.ts`, `src/forge/editor/06_output_routing.js:53,283` (`oze`/`TK`/`Pze`/`gze`/`cS`, `__xensonarReadCarrierDescriptorShadowReport`), `src/forge/analysis/06_polyphonic_transfer.js:25` (`__xenCompileCarrierGeometry`) | Projects painted spectral figures through carrier machines (Antonia, Bert, Cecilia, HarmonicXplorE, Pure Dieter, Spectral Synthesis, Emilia, Fractalia, Forge Voices), compiles polyphonic note geometry, renders synth audio, computes seam descriptors, and exports contract-bound WAV or Pink-lane handoffs. |
| `forge.donor.library_and_rich_transfer` | `[VERIFIED]` | `directly_callable_global` | `src/forge/ui/02_donor_routing_and_hearing.js:252` (`__XenDonorAccess`), `src/storage/01_donor_library.js:168` (`__XenDonorLibrary`), `src/forge/rich_transfer/01_rich_transfer_dsp.js:885` (`createRichTransferDSP`) | Full donor asset CRUD (including saving PCM from Wave Editor / songs back as donors) and Phrase Retune / Stereo Spectral Passage Implant resynthesis DSP. |
| `forge.melodic_loop.composer_and_storage` | `[VERIFIED]` | `ui_bound_only` | `src/post-oct/005-xen-melodic-compact-idb01.js:314` (`__XenMelodicCompact`), `src/rooms/canonical.js:229` (`__xenMlNoteClip`), `src/ts/runtime/melodicPhraseBuilders.ts`, `src/ts/runtime/melodicLoopDomain.ts` | Microtonal 8-track loop composer (synth/Nodal/Entrophon/sample lanes, note clips, local pitch/dynamic fields) backed by `xensonar-melodic-compact-v1` and `xensonar-melodic-samples`. Pure phrase/domain builders are headless; editor/audition UI lives in lazy room `canonical`. |

---

### 2.6 Drum & Bass Engine

| Capability ID | Status | Addressability | Core Entry Points | Musical / Functional Role |
| :--- | :--- | :--- | :--- | :--- |
| `rhythm.tempo_map.live_clock_and_ramps` | `[VERIFIED]` | `directly_callable_bundle_scope` | `src/rhythm/liveTempoMap.js:11` (`__XenLiveTempo`) | Shared beat-to-audio-time clock with smooth tempo ramps (`request(toBpm, beats)`), bar alignment, and warp specs. |
| `rhythm.drums.pattern_manager_and_eq` | `[VERIFIED]` | `directly_callable_bundle_scope` | `src/rhythm/05_canonical_selection.js:9` (`__mlSharedDrumMachine`), `src/rhythm/04c_drum_scheduler_and_transport.js:1` (`MIe`), `src/ts/runtime/drumEqAndBeatLibrary.ts` | Multi-layer step pattern normalization (1..32 custom segments/bar, per-step probability), 360-point per-lane Drum EQ biquad coefficients, live drum scheduling, and `xensonar-drum-config-library` persistence. |
| `rhythm.drums.dub_echo` | `[VERIFIED]` | `directly_callable_bundle_scope` | `src/rhythm/02_bass_and_rack.js:260,359` (`__xenDrumEchoTimes`, `__xenDrumEchoThrow`), `src/ts/live/liveRoomContracts.ts` | DUB03 tempo-synced / free-ms Drum Dub Echo with per-lane send masks, tuplet ratios, live throw triggers, and strict `<= 3.9 s` delay safety bounds. |
| `rhythm.bass.daw_transforms_and_grid` | `[VERIFIED]` | `directly_callable_bundle_scope` | `src/ts/bass/bassDawTools.ts:109-381`, `src/rhythm/02_bass_and_rack.js:27,48` (`__xenBassSessionClipInstall`, `__XenBassPlayhead`), `src/handoff/00_chat_feature_addons.js:67` (`__XenBassGrid`) | Pure algorithmic bassline editing (`quantize`, `humanize`, `legato`, `rotate`, `transpose`, `scaleTime`, `reverse`, `double`, ratchets, glide Hz), live session clip install, and independent microtonal Bass Grid. |

---

### 2.7 Wave Editor, Spectral Paint & Song Structure

| Capability ID | Status | Addressability | Core Entry Points | Musical / Functional Role |
| :--- | :--- | :--- | :--- | :--- |
| `wave.core.pcm_document_editing` | `[VERIFIED]` | `directly_callable_global` | `src/post-oct/015-xen-wave-editor-w01-modules.js:1326` (`__XenWaveCoreW01`), `src/post-oct/015d-xen-wave-ui-structure-and-project-w01.js:1341` (`__XenWaveUIW01`) | Headless non-destructive PCM document engine: edit ops, undo/redo, smart seam splicing, zero-crossing snap, resampling, BS.1770 LUFS / True-Peak metering, WAV export, and `.xenwave` project codecs. |
| `wave.dsp.fx_repair_and_structure_transfer` | `[VERIFIED]` | `directly_callable_global` | `src/post-oct/015c-xen-wave-dsp-w01.js:3274` (`__XenWaveDSPW01`), `015c-xen-wave-repair-w01.js:912` (`__XenWaveRepairDSP`), `015c-xen-wave-structure-w01.js:2111` (`__XenWaveStructureDSP`), `src/quickrack/equalizer/eq-ui.js:162` (`__XenWaveOfflineEQ`) | Worker-capable offline stereo FX chains with parameter automation and tail modes (`truncate`/`overlay`/`extend`), restoration (`noiseReduction`, `declip`, `declick`, `dehum`), offline EQ, and Structure Transfer DSP. |
| `wave.spectral_paint.sessions_and_material_graph` | `[VERIFIED]` | `ui_bound_only` (rendering) / `directly_callable_global` (store) | `src/post-oct/015d-xen-wave-spaint-cursor-and-layers-w01.js:1083` (`__XenSpectralPaint`), `src/post-oct/015d-xen-wave-material-store-w01.js:535` (`__XenMaterialStore`) | Layered spectrogram painting, donor/partials transfer, perspective-warped stamps, and non-destructive per-clip Material Graph recipe storage (`xensonar-material-graph-v1`). |
| `wave.analysis.song_structure_taktometer_and_tonal_map` | `[VERIFIED]` | `directly_callable_bundle_scope` (lazy room) | `src/rooms/00_song_parts.js:191,296`, `src/rooms/02_lab_meter_and_parts.js:109` (`__xenSongPartsExport`), `src/ts/wave/{songStructure,meterMap,tonalMap,partRelations,partReturn}.ts` | Musical form segmentation (`A`, `B`, `B'`), part-return relation descriptions, meter change maps, Taktometer bar/count readings & mask fitting, and per-range tonal key maps (Blob-Worker serializable). |

---

### 2.8 Nodal Installation, Myzel, Psy Lab & XenPolar (Rooms III & IV)

| Capability ID | Status | Addressability | Core Entry Points | Musical / Functional Role |
| :--- | :--- | :--- | :--- | :--- |
| `nodal.backend.model_synthesis_and_installation` | `[VERIFIED]` | `directly_callable_global` | `src/nodal/05_installation_bridge.js:265` (`XenSonarNodalBackend`), `src/nodal/04b_live_player_and_admission.js:34` (`createNodalLiveRuntime`), `src/nodal/01_instrument_model.js:1295` (`__XenNodalBuiltinTroodle`), `src/ts/runtime/room3ResidentExcitation.ts` | Physical/modal Nodal synthesis (`xensonar-nodal-instrument-v1` AudioWorklet), cost-bounded voice admission gate, patch library, live installation bridge, and Room III resident excitation coupling. |
| `psylab.synth.engine_patches_and_fx` | `[VERIFIED]` | `directly_callable_bundle_scope` (lazy room) | `src/post-oct/034b-xen-room-psylab-ui.js:625` (`PsyEngine`, `LiveHost`, `fxRender`, `fxPatches`, `fxBus`, `gridHz`, `gridRes`), `src/ts/psylab/psylabContracts.ts` | 56-parameter microtonal Psy Lab AudioWorklet (`xen-psylab-v1`), factory/user patch bank, live synth lane host, and offline/bus Psy FX for Multitrack. |
| `xenpolar.variante.room` | `[PLAUSIBLE / UNVERIFIED]` | `unverified_or_opaque` | `src/post-oct/035-xen-room-xenpolar.js:4` (`__xenVariante`), `src/ts/xenpolar/xenpolarContracts.ts` | Deferred Variante / XenPolar room tapping live master via `__xenMultitrackBridge`. Contract types are verified (`PolarStepIndex`, `PolarAgentId`), but the generated bundle's imperative API was not fully traced in Phase I. |

---

### 2.9 Multitrack Arrangement (Room V)

| Capability ID | Status | Addressability | Core Entry Points | Musical / Functional Role |
| :--- | :--- | :--- | :--- | :--- |
| `multitrack.inbox.ingest_and_tempo_detect` | `[VERIFIED]` | `directly_callable_global` | `src/post-oct/033-xen-multitrack-shared.js:153` (`__XenMultitrackInbox`) | Headless durable audio clip/stem ingestion into IndexedDB `xensonar-multitrack-v1` with automatic tempo detection and event notification (`xensonar:multitrack-inbox`). |
| `multitrack.roundtrip.wave_editor_clip_edit` | `[VERIFIED]` | `directly_callable_global` | `src/post-oct/033-xen-multitrack-shared.js:304` (`__XenMultitrackRoundTrip`) | Atomic single-clip edit round-trip from Room V into the Wave Editor and back, with clip-identity conflict rejection and undo snapshot handoff. |
| `multitrack.timeline.arrangement_and_mixdown` | `[VERIFIED]` | `ui_bound_only` (timeline) / `directly_callable_global` (`__XenAudioCapture`) | `src/post-oct/032-xen-room-multitrack.js:618`, `032-xen-room-multitrack-dsp.js:101`, `033-xen-multitrack-shared.js:384` (`__XenAudioCapture`), `src/ts/multitrack/multitrackContracts.ts` | Multi-track timeline arrangement (fades, track FX, Spiral/Psy sends, breakpoint automation, Master Strip), live mic capture (`xen-mt-capture` worklet), and offline LUFS mixdown / ZIP stem export. |

---

### 2.10 Recording, Persistence, Sessions & Export

| Capability ID | Status | Addressability | Core Entry Points | Musical / Functional Role |
| :--- | :--- | :--- | :--- | :--- |
| `recording.master.take_and_long_archive` | `[VERIFIED]` | `ui_bound_only` (hook) / `directly_callable_global` (encoders) | `src/audio/03_recorder.js:261,2236`, `src/audio/00_dsp_primitives.js:1439` (`__XenWav`), `src/audio/03_flac_encoder.js:306` (`__XenFlacEncode`) | Stereo master recording (RAM <= 15 min, automatic lossless disk archive <= 2 h), live markers, grid/song-part crop slicing, WAV/FLAC export, and cross-room send. |
| `recording.stems.parallel_capture_to_multitrack` | `[VERIFIED]` | `directly_callable_global` | `src/post-oct/036-xen-stem-recorder.js:282` (`__XenStemRecorder`), `src/app/forge/01_room_shell.js:2017` (`__XenLiveStemSource`) | Parallel multi-stem recording (split by role or instrument; pre-/post-EQ tap; <= 5 min) delivered directly as separate tracks to `__XenMultitrackInbox`. |
| `persistence.sessions.v2_meta_store` | `[VERIFIED]` | `directly_callable_bundle_scope` | `src/mix/03_meta_menu__after_v2-session-store.js:1,90` (`__XenMetaSessions`, `__XenM13BootStatus`, `__XenM9ArchiveStatus`), `src/sessions/v2-session-store.js:2250` | Full Live Room session save/recall (Quick Rack, Grid + Bass Grid profile, Drum workspace, Mixing Desk, takes, and broken-reference diagnostics). |
| `persistence.package_station.xenpack_archive` | `[VERIFIED]` | `directly_callable_global` (lazy) | `src/package_station/00_lazy_boot.js:12` (`__XenPackageStation4`), `01_binary_archive.js:1801`, `02_export_selection.js:73` | Scoped/complete `.xenpack` v4 workspace export, verification, preview/restore, audio cataloguing, and orphaned-asset storage optimization. |
| `infra.runtime.lazy_loader_room_bus_and_shadow` | `[VERIFIED]` | `directly_callable_global` | `src/startup/00_room_and_function_dispatch.js:204` (`__XenLazyLoader`), `02_runtime_hygiene.js:656,667` (`__XenRoomBus`, `__XenRuntimeHygiene`), `src/ts/runtime/versionedStore.ts:341` (`XEN_IDB_CATALOG`) | On-demand compilation of lazy studio rooms/chunks, TTL cross-room delivery bus, 23-database IndexedDB inventory, and runtime TypeScript contract shadow validation. |

---

## 3. Proposed Future Agent Harness Interfaces `[PROPOSED INTERFACE — NOT IMPLEMENTED]`

None of the following interfaces exist in XenSonar today. They represent the minimal, architecture-aligned facade layer recommended for Phase II so an AI agent can orchestrate end-to-end musical workflows cleanly without DOM fragility or hot-path interference:

1. **`window.__XenAgentHarness` (Cold-Plane Control Facade)** `[PROPOSED INTERFACE]`
   - Aggregates read-only introspection (`state()`, `clock()`, `storage()`, `shadowHealth()`) and validated command methods wrapping existing Tier 1 & Tier 2 capabilities (`tuning.*`, `rhythm.tempo`, `rhythm.drums`, `rhythm.bass`, `material.register`, `forge.*`, `wave.*`, `multitrack.inbox`, `recording.stems`, `sessions.*`).
2. **Live Performance & Master Recorder Command Adapter** `[PROPOSED INTERFACE]`
   - Lifts Live Room note/ripple trigger primitives and Master Recorder `start/stop/marker/export` out of React hook closures into a single owner that respects voice admission gates, key ownership invariants, and Web Audio user-gesture unlock.
3. **Headless Multitrack Arrangement & Mixdown Service** `[PROPOSED INTERFACE]`
   - Decouples `sanitize/loadProject/saveProject`, clip placement, and offline LUFS mixdown/ZIP export from `XenMultitrackRoom` UI dialogs (`window.prompt` / `window.confirm`), enforcing `__XenMultitrackContracts` on every write.
