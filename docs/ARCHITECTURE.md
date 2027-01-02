# Architecture & Source Walkthrough

## Application Delivery Format

XenSonar ships as **a single, self-contained, offline-capable `index.html`**, assembled from `source-manifest.json` + `src/**` + `styles/**` via `node tools/build.cjs` (byte-identical to `python3 tools/build.py`; verified with `--check` in CI).

- All CSS layers (`styles/areas/`) and script sections (`src/`) are stitched into `src/index.template.html` and minified with `esbuild 0.25.10` (`tools/minify.cjs`).
- **Zero external `<script src>` dependencies**: everything works offline, including via `file://`.
- Heavy studio rooms (Material Forge, Melodic Loop, Nodal Center, Psy Lab, Multitrack) and offline DSP engines are embedded as lazy `<script type="application/x-xensonar-room">` / `<script type="application/x-xensonar-function">` payloads and parsed on first entry.
- Because `tools/minify.cjs` compacts the final HTML, clean multi-line formatting and documentation comments in `src/` carry **zero runtime or bundle-size penalty**.

---

## System Components

- **Main Room / Live Performance (Room I, `src/ts/live/`):** Microtonal grid playfield, Keyboard, Particles, Wave Starter, Drone, Drums, Bass, Timing, Routing, Volume/Pan/EQ, DJ Mixing Desk (`src/ui/07_dj_mix_stage.js` & `07b_dj_mix_stage_deck_and_api.js`), and Master/Mix bus.
  - Full subsystem map, ownership matrix, and semantic unit invariants: `docs/LIVE_ROOM_ARCHITECTURE.md`.
  - Semantic TypeScript contracts (`src/ts/live/liveRoomContracts.ts` + `src/ts/live/liveRoom.d.ts`, verified via `npm run typecheck:live` / `tsconfig.live.json`) enforce branded units (`TempoBpm`, `BeatPosition`, `SixteenthIndex`, `AudioSeconds`, `FrequencyHz`, `Cents`, `Decibels`, `StereoPan`), DUB03 delay bounds (`<= 3.9 s`), and tempo-segment / drum-event / deck / route / F52-EQ validation (`__XenLiveRoomContracts`).
- **Rhythm Engine & Live Stage (`src/rhythm/`):** Shared Main Room transport with beat/bar clocks; Drum Pattern Manager is the active owner (separate from legacy drum helpers). Dub Echo builds on the **active** Drum Rack. The core stage files are split into:
  - `src/rhythm/02_bass_and_rack.js` — Bass synth/clip player, Drum Echo DSP/UI, Drum Global EQ, and Drum Rack.
  - `src/rhythm/02a_session_power_and_room_shell.js` — Session recording contour, Quiet Core Power, traffic/wake guards, and room playfield entry.
  - `src/rhythm/liveTempoMap.js` — Beat-to-audio-time mapping shared by the rhythm scheduler, Root Follow and Hold.
  - `src/rhythm/02b_room_shell_and_playfield_handlers.js` & `02c_room_persistence_and_stage_shell.js` — `__XenRoomErrorBoundary`, constellation/playfield gesture handlers, active-room/scroll persistence, and Main Room stage shell layout.
  - `src/rhythm/03_live_drum_bodies.js` & `03b_drum_agents_and_canvas_ui.js` — Live drum bodies & Refucktor Workbench FX paired with Drone/Refucktor sync (`k2e`), agent label sprite cache, and Drum Agent canvas UI.
  - `src/rhythm/04b_drum_step_probability_and_scheduler.js` & `04c_drum_scheduler_and_transport.js` — Drum step probability & pattern editors paired with the live drum scheduler loop (`MIe`) and transport sync.
- **Voice Ownership, Live Voice Runtime, Entrophon & Root Follow Loop (`src/audio/`):**
  - `src/audio/01_voice_and_rfl_ownership.js` & `01a_drum_eq_and_beat_library.js` — Active voice ownership, material voice mix/pitch/pan binding, LRF52 primary routing, and `__xenIDBTransaction`, paired with F52 360-point Drum EQ DSP/worker and Drum Beat/Config Library persistence.
  - `src/audio/materialPackage.js` — Material export metadata, tempo policy, and registration into the material library.
  - `src/audio/01b_material_library_and_rfl_bank.js` & `01c_rfl_preview_and_parallel_runtime.js` — Material library events/hydration, Starter Native runtime, and RFL bank, paired with `__XenRFLPreviewEvents`, live RFL preview scheduling, and `__xenParallelMaterialRuntime`.
  - `src/audio/entrophon/02_worklet_and_voice_backend.js`, `02b_particle_fx_and_async_samples.js` & `02c_entrophon_sample_loader_and_voices.js` — Entrophon AudioWorklet processor & voice backend, paired with the `ML` LRU stem cache, P3C Particle FX snapshots, async sample ownership guards, and sample loader/voice playback builders.
  - `src/audio/03_rfl_transport_legacy.js` & `03b_rfl_pattern_and_sample_playback.js` — RFL transport scheduling, fast synth reconnect, master recorder hook, and live tempo-warped pattern/sample playback.
  - `src/app/forge/02_boot_and_workspace_tools.js`, `02a_builtin_composition_scores.js`, `02b_workspace_pattern_and_bass_tools.js`, `03_spectral_grid_and_archives.js`, `04_profiles_and_body_models.js` & `src/runtime/instrument/11_recording_and_granular_controls.js` — Forge boot/dirty-raster/sample-anchor helpers, built-in 31-EDO Jazz / 12-EDO Jazz / Baroque JI composition scores, spectral grid/stamp archive tools, listening-mode profiles, and Root-Follow granular bridge controls, delegating pure domain math to TypeScript modules `src/ts/runtime/melodicLoopDomain.ts` (TS-MOD-19), `src/ts/runtime/spectralGridRaster.ts` (TS-MOD-20), `src/ts/runtime/carrierBodyProfiles.ts` (TS-MOD-21 & TS-MOD-25 V2 freshness DAG/body-source models), `src/ts/runtime/melodicSampleMath.ts` + extended `localFieldCurves.ts` (TS-MOD-22), `src/ts/runtime/spectralArchiveCodec.ts` (TS-MOD-23), and `src/ts/runtime/granularBridgeMath.ts` (TS-MOD-24). All `src/ts/core/**`, `src/ts/runtime/**`, and `src/ts/bass/**` modules — plus 38 productive core JS boundary files annotated with `// @ts-check` (including 100% of `src/contracts/*.js`, core startup/boot/hygiene, Forge snapshots, and RFL direct synthesis bridges) across 7 subsystem `tsconfig.*.json` projects (Stage C4 Waves 1–3) — are strictly verified via `npm run typecheck:subsystems`.
  - `src/audio/05_live_voice_runtime.js`, `05ab_wave_starter_sample_preview_and_synth.js` & `05b_wave_starter_attack_and_direct_synth.js` — Live voice pool/admission, sample preview owner, granular scheduling clock, wave-starter synth presets, and Hold composite integrity, paired with P3C Wave FX, attack congestion budgets, and Direct Synth / PsyLab / Thunder lanes.
  - `src/mix/03_quick_menu__before_eq-core.js`, `03b_one_shot_assignments_and_worker.js`, `03_quick_menu__after_eq-core__after_eq-ui.js` & `03c_quick_dock_and_mute_controls.js` — Quick Rack preset catalog, nudge feedback, One-Shot Fill worker, Loop Rack bar editor, and draggable floating QuickDock / mute controls.
  - `src/runtime/instrument/05_timing_and_admission.js`, `05a_resident_raw_cache_and_grain_sync.js`, `05b_recipe_zip_and_export_runtime.js`, `09_monitoring_and_manual_patterns.js` & `09a_drone_controls_and_master_recorder_rack.js` — Voice admission control, resident raw PCM cache / grain sync, recipe/EQ ZIP export, monitoring/hotkeys/tempo ramp, and drone controls + Master Recorder rack.
  - *Audio Material* plays granularly via the resident AudioWorklet (fragment profile prepared in a classic Worker so `file://` works offline).
  - *Melodic Loop* arrives as a note plan and is **synthesized directly**: factory synths as oscillator voices, Nodal via the live Nodal player, Entrophon via per-note C11 rendering at the followed pitch (`src/audio/rfl/03_nodal_direct.js`, `04_entrophon_direct.js`). Only raw audio blocks inside a Melodic Loop remain granular (hybrid path). Offline pre-rendering is only used for custom instruments.
- **Sound Generators & Microtonal Tuning:** Nodal Center, SpectralForge / Material Forge, Donor Workshop (Timbre & Material, Rich Transfer Phrase/Spectral, Dual Donor), Fractalia, Emilia, Forge Voices, Root Follow, and microtonal grid systems. **Never assume 12-EDO globally.**
- **Material Forge / Spectral Forge Decomposition (`js-019-xen-room-lab`, `js-019f-xen-chunk-forge-hearing-ui`, `src/ts/forge/`):**
  - Full subsystem map, ownership matrix, and semantic unit invariants: `docs/SPECTRAL_FORGE_ARCHITECTURE.md`.
  - Semantic TypeScript contracts (`src/ts/forge/forgeContracts.ts` + `src/ts/forge/forge.d.ts`, verified via `npm run typecheck:forge` / `tsconfig.forge.json`) enforce branded units (`FrequencyHz`, `AudioSeconds`, `SampleIndex`, `DetuneAmount`, `GridRow`, `DonorId`) and passage/grid/region/transfer validation (`__XenForgeContracts`).
  - `src/forge/ui/02_donor_routing_and_hearing.js`, `02b_hearing_device_layers.js` & `02c_hearing_workbench_dialog.js` — Donor routing store (`__createDonorRoutingF317`), hearing device layer inspector (`d$`), and Hearing Workbench dialog (`DHe`).
  - `src/rooms/01b_lab_forge_voices.js` — Forge Voices harmonic synthesis DSP & voice editor panel.
  - `src/rooms/lab.js` — IIFE entry, scroll navigation, and room visibility context.
  - `src/rooms/02b_lab_spectral_canvas_and_tools.js` & `02b2_lab_canvas_viewport_and_renderer.js` — SpectralForge paint tools and stamp gallery, paired with viewport projection, stamp boundary, main interactive canvas renderer (`r4e`), and overlays.
  - `src/rooms/02c_lab_raw_audio_and_intake.js` & `02c2_lab_waveform_and_detail_preview.js` — Microphone capture, raw audio import/trimming, donor intake flows, paired with Takt/Golden waveform renderers, Native Morph & Offline EQ portals, `RGe`, and Timbre Provenance.
  - `src/rooms/02d_lab_workspace_and_hearing.js`, `02d2_lab_hearing_and_donor_ui.js` & `02d3_lab_stamp_library_and_donor_selector.js` — Workspace layout, `__F341BaseHearing`, spectrogram mini-renderer, `__CustomStampLibrary`, `__ForgeRichTransfer`, and `__DonorSelectorF315`.
  - `src/rooms/02e_lab_donor_v2_analysis.js` — Carrier/Donor V2 skeleton, continuity, and binding analysis.
  - `src/rooms/02f_lab_synthetic_forge_room.js` — Synthetic Forge room shell, pitch header state, spectrogram preview, and main workspace host.
  - `src/rooms/03_lab_donor_workshop_panels.js` — Donor Workshop spectrogram/heatmap visuals, Carrier miniatures, Gestalt/Material/Cecilia panels, expert controls, and output card.
  - `src/rooms/04_lab_dual_donor_workbench.js` — Dual Donor A+B Assembly workbench, spectrum region editor, numeric marking, and session import/export.
  - `src/rooms/05_lab_donor_workshop_dialog.js` — 4-mode Donor Workshop dialog shell, Workshop launcher, hearing-mode wrapper (`QGe`), and chunk exports.
  - `src/forge/rich_transfer/01_rich_transfer_dsp.js` & `02_rich_transfer_ui.js` — Phrase Retune & Stereo Spectral Passage Implant DSP and UI.
- **Melodic Loop / Canonical Room Decomposition (`js-018-xen-room-canonical`, `src/ts/melodic/`):**
  - Full subsystem map, ownership matrix, and semantic unit invariants: `docs/MELODIC_LOOP_ARCHITECTURE.md`.
  - Semantic TypeScript contracts (`src/ts/melodic/melodicContracts.ts` + `src/ts/melodic/melodic.d.ts`, verified via `npm run typecheck:melodic` / `tsconfig.melodic.json`) enforce branded microtonal/timing units (`FrequencyHz`, `PitchRatio`, `Cents`, `StepIndex`, `StepDuration`, `TempoBpm`, `AudioSeconds`) and composer/note/track/restore validation (`__XenMelodicContracts`).
  - `src/rooms/canonical.js` — IIFE entry, live panning, Note Clips (`__mlNoteClip`), transport controls, and library hydration.
  - `src/rooms/03_canonical_melodic_samples_and_export.js` & `03b_canonical_preview_audition_and_export.js` — Melodic sample slicing/warp/image import, paired with loop/source preview audition lifecycle and offline mixdown/WAV export.
  - `src/rooms/04_canonical_melodic_editors_and_panels.js` & `04b_canonical_pitch_and_fragment_panels.js` — Track, scale, expression, and clip parameter editors, paired with microtonal pitch evaluator (`eF`), scale/fragment panels, and SFML handoff ack.
  - `src/rooms/05_canonical_melodic_composer_and_canvas.js` & `05b_canonical_melodic_canvas_and_editor.js` — Canonical melodic composer panels paired with the interactive piano-roll/microtonal canvas renderer, lane editing, and audio-paint helpers.
  - `src/rooms/06_canonical_room_controller.js` & `06b_canonical_room_shell_and_transfers.js` — Room gesture controllers paired with Wheel melodic handoff, canonical room shell (`eKe`), Forge carrier transfer (`__f334CreateTransfer`), and chunk export.
- **Nodal Center & Myzel Decomposition (`js-020-xen-room-nodal`, `src/nodal/`, `src/myzel/`, `src/ts/nodal/`):**
  - Full subsystem map, ownership matrix, and semantic unit invariants: `docs/NODAL_CENTER_ARCHITECTURE.md`.
  - Semantic TypeScript contracts (`src/ts/nodal/nodalContracts.ts` + `src/ts/nodal/nodal.d.ts`, verified together with `nodalDeviceMatrix.ts`, `nodalModulationMatrix.ts`, and `residentNodeTuning.ts` via `npm run typecheck:nodal` / `tsconfig.nodal.json`) enforce branded units (`FrequencyHz`, `Cents`, `PitchRatio`, `AudioSeconds`, `SampleRateHz`, `NormalizedUnit`, `BipolarUnit`, `DspCostUnits`, `NodeId`), non-octave period wrapping (e.g. Bohlen-Pierce `3/1`), and admission/node/Scala/plan validation (`__XenNodalContracts`).
  - `src/nodal/04_audio_runtime.js` & `04b_live_player_and_admission.js` — Nodal AudioWorklet processor (`xensonar-nodal-instrument-v1`) and shared Hold clock helpers paired with `createNodalAdmissionGate`, workload planning, and `createNodalLiveRuntime`.
  - `src/myzel/01_effect_mapping.js`, `01b_resonance_hud_and_loop_bridge.js` & `01c_scala_tuning_and_workbench.js` — Myzel effect mapping and Resonance HUD/loop bridge paired with the Scala `.scl` parser/exporter (`__xenScalaParse`, `__xenScalaDownload`) and Period/Resonance Workbench dialog.
  - `src/rooms/nodal.js` — IIFE entry, Melodic/Nodal bridge helpers, `NodalModalMap`, `NodalAuditionSpectrum`, `NodalSoundDesigner`, and `MyzelCosmosReadout`.
  - `src/rooms/02_nodal_room_playfield_and_gate.js` — `NodalRoomHeader`, Nodal playfield shell, ball controls, `MyzelG2EffectEditor`, Mycelium Gate animation, and legacy room shell.
- **Wave Editor (W01), Decomposed Spectral Paint & Multitrack (`src/post-oct/`, `src/ts/wave/`):**
  - Full subsystem map, ownership matrix, and semantic unit invariants: `docs/WAVE_EDITOR_ARCHITECTURE.md`.
  - Semantic TypeScript contracts (`src/ts/wave/waveContracts.ts` + `src/ts/wave/wave.d.ts`, verified via `npm run typecheck:wave` / `tsconfig.wave.json` with `checkJs: true` on `015c-xen-wave-mod-w01.js`) enforce branded units (`AudioSeconds`, `Milliseconds`, `SampleIndex`, `SampleRateHz`, `FrequencyHz`, `Decibels`) and runtime channel/document/transfer validation (`__XenWaveContracts`).
  - Core PCM/edit kernel (`src/post-oct/015c-xen-wave-dsp-w01.js`) sharing BS.1770 loudness, True Peak, `encodeWav`, `zeroCrossing`, and `__XenOfflinePCM` across Multitrack and Room IV.
  - Wave Editor UI (`js-015d-xen-chunk-wave-editor-ui`) is split into five sequential slices:
    - `src/post-oct/015d-xen-wave-ui-w01.js` — Canvas helpers, `Editor` core, keyboard shortcuts, workspace/scratchpad, golden move, and pointer edit entry.
    - `src/post-oct/015d-xen-wave-ui-overlays-and-edits-w01.js` — Canvas geometry, meter/selection overlays, lifecycle update/dispose, document publish, edit pipeline, and context menus.
    - `src/post-oct/015d-xen-wave-ui-fx-and-transport-w01.js` — Dialog shell, viewport/range controls, Offline FX chain & Parameter Mod, and VSync playheads.
    - `src/post-oct/015d-xen-wave-ui-transfer-and-analysis-w01.js` — Send popover, audio preview, WAV/FLAC/Multitrack export, Pitch/Time stretch, Detail Repair, and Structure Blueprint capture/import.
    - `src/post-oct/015d-xen-wave-ui-structure-and-project-w01.js` — Structure Transfer studio, Audio Analysis dialog, `.xenwave` Project I/O, and `__XenWaveUIW01` export.
  - Spectral Paint (`js-015d2-xen-chunk-wave-spaint`) is organized into five sequential domain slices plus the Layers Dock UI:
    - `src/post-oct/015d-xen-wave-spaint-w01.js` — Constants, icons, stamp-warp/PCM helpers, `SpectralPaint` lifecycle, toolbar/params, FX brush, and Live Harmony Grid.
    - `src/post-oct/015d-xen-wave-spaint-donor-and-partials-w01.js` — Rhythm grid, Extract & Donor brush, and Spectral Partials editor.
    - `src/post-oct/015d-xen-wave-spaint-stamps-and-render-w01.js` — Stamp library & Perspective Warp, UI sync, Loupe audio audition, and Session/Worker/Material-Graph/Native Morph render engine.
    - `src/post-oct/015d-xen-wave-spaint-strokes-and-overlay-w01.js` — Brush/Morph/Star/Lift/Line/Stamp strokes, undo/redo/apply, and spectrogram overlay drawing.
    - `src/post-oct/015d-xen-wave-spaint-cursor-and-layers-w01.js` — Hardware/fast-sprite cursors, Chaos Star lens, mirror sprites, layer-stack composite bridge, and module export.
  - **Multitrack Room (`js-020b-xen-room-multitrack`, `src/ts/multitrack/`):**
    - Full subsystem map, ownership matrix, and semantic unit invariants: `docs/MULTITRACK_ARCHITECTURE.md`.
    - Semantic TypeScript contracts (`src/ts/multitrack/multitrackContracts.ts` + `src/ts/multitrack/multitrack.d.ts`, verified via `npm run typecheck:multitrack` / `tsconfig.multitrack.json`) enforce branded units (`BeatPosition`, `BeatDuration`, `AudioSeconds`, `SampleIndex`, `TempoBpm`, `Decibels`, `StereoPan`) and cross-realm-safe channel/clip/track/project/inbox validation (`__XenMultitrackContracts`).
    - Split into three sequential room modules plus shared inbox/capture services (`033-xen-multitrack-shared.js`):
      - `src/post-oct/032-xen-room-multitrack-dsp.js` — Offline mixdown, fade envelopes, LUFS finish pass, ZIP exporter, embedded CSS, and clip subcomponents.
      - `src/post-oct/032b-xen-room-multitrack-ui-panels.js` — Stateless presentation panels (`XmtHeader`, `XmtTransportBar`, `XmtMaterialMasterBar`, `XmtListView`, `XmtSelectionBar`, `XmtTrackFxBar`) and tooltips.
      - `src/post-oct/032-xen-room-multitrack.js` — `XenMultitrackRoom` timeline workspace, transport state, inspector, and room registration.
  - **Schwebwerk (`js-040-xen-chunk-schwebwerk`, `src/ts/schwebwerk/`, `src/mix/02b_schwebwerk.js`):** Live Room synth whose voices tune by listening; one AudioWorklet with one output per lane, sound editor over the Live Room. See `docs/PATCH_SCHWEBWERK-LIVE-01.md`. The per-sample loops run as compiled SIMD code (`src/ts/schwebwerk/simd.ts`, source `native/dsp/schwebwerk_simd.cpp`), with the same loops in TypeScript as the fallback.
  - **Holomorph (`src/holomorph/`):** Live Room synth that folds a turning point on the unit circle; its partials' relatives sit on the live grid. One stereo AudioWorkletNode per active lane, shared module and lazy chunk. See `docs/HOLOMORPH_ARCHITECTURE.md`. Compiled SIMD loops as in Schwebwerk (`src/holomorph/02b_simd.js`, source `native/dsp/holomorph_simd.cpp`); see `docs/PATCH_LIVE-PERF-02.md`.
  - **Sound window (`src/soundpanel/`, `src/mix/01c_sound_panel.js`, `src/audio/05c_classic_sounds.js`):** the "Edit" window of every Live Room sound family, own Classic sounds, and the particle echo of the sustained synths. See `docs/PATCH_SOUND-PANEL-01.md`.
  - **Scale Archive (`js-043-xen-chunk-scale-archive`, `src/scalearchive/`):** tab of the Grid Workbench; searches a starter set and a Scala archive the player has loaded, plays scales and imports them as grids. See `docs/PATCH_SCALE-ARCHIVE-01.md`.
  - **Psy Lab Room (`js-020c-xen-room-psylab`, `src/ts/psylab/`):**
    - Full subsystem map, ownership matrix, and semantic unit invariants: `docs/PSYLAB_ARCHITECTURE.md`.
    - Semantic TypeScript contracts (`src/ts/psylab/psylabContracts.ts` + `src/ts/psylab/psylab.d.ts`, verified via `npm run typecheck:psylab` / `tsconfig.psylab.json`) enforce branded units (`FrequencyHz`, `Cents`, `AudioSeconds`, `Milliseconds`, `NormalizedUnit`, `MidiVelocity`, `TempoBpm`, `PsyParamIndex`, `PsyPatchId`) and patch/metronome/voice-trigger/bounce validation (`__XenPsyLabContracts`).
    - Split into two sequential room modules:
      - `src/post-oct/034-xen-room-psylab.js` — 56-parameter AudioWorklet DSP engine (`xen-psylab-v1`), `PsyEngine`, factory presets, persistence, `LiveHost`, and `Metronome`.
      - `src/post-oct/034b-xen-room-psylab-ui.js` — Scoped CSS, `PsySlider`, Mandala canvas renderer, playfield geometry, `XenPsyLabRoom`, and frozen room API export.
  - **XenPolar / Variante Room (`js-020d-xen-room-xenpolar`, `src/ts/xenpolar/`):**
    - Full subsystem map and semantic unit invariants: `docs/XENPOLAR_ARCHITECTURE.md`.
    - Semantic TypeScript contracts (`src/ts/xenpolar/xenpolarContracts.ts` + `src/ts/xenpolar/xenpolar.d.ts`, verified via `npm run typecheck:xenpolar` / `tsconfig.xenpolar.json`) enforce shared branded physical units from `src/ts/core/units.ts` plus Polar canvas/step units (`PolarStepIndex`, `PolarCanvasX`, `PolarCanvasY`, `PolarAgentId`) and runtime params/grid/agent validation (`__XenPolarContracts`).
- **Recording / Export:** Long Master Recording with chunked temporary audio storage, WAV/FLAC export, and safety fallback. Distinct from Package Station backups.
- **Persistence:** Sessions, drum beats, instruments, EQs, and assets each have dedicated state owners across `localStorage`, IndexedDB, and OPFS. Always read JSON storage via `__xenSafeReadJsonStorage` or a guarded `try/catch`.
- **Shared scalar helpers (TS-MOD-26):** `clampNum`, `clampNumLo`, `clampFinite`, `clampFiniteHi`, `clampUnit`, `lerpNum`, `finiteOr`, `meanOf`, `round3`, `clockMs`, `yieldTask` live in `src/ts/core/numeric.ts` and are bound once for the main bundle in `src/startup/01_shared_numeric.js`. The clamp variants differ for NaN and for `lo > hi`; pick by the table in the module. Do not add private copies (`tests/ts_mod26_shared_numeric.test.cjs` fails), and do not use them in functions that are sent to a Worker as text. Cache-key hashing and rounding: `src/ts/core/stableIdentity.ts`.
- **Spectral Synthesis and donor atlas (TS-MOD-27/28):** `src/ts/forge/spektralSynthese.ts` (picture measurement, HarmonicXplorE profile, three envelope passes, cache key) and `src/ts/forge/donorTimbreAtlas.ts` (atlas cells, leak rating, anchor binding), bound in `src/forge/editor/03_synthetic_sound_engines.js`.
- **Melodic phrase builders (TS-MOD-29):** `src/ts/runtime/melodicPhraseBuilders.ts` (note factory, chord strums, bass patterns, composition motifs), bound as `Fi`, `w7`, `UL` and behind `lR` in `src/app/forge/02_boot_and_workspace_tools.js`. Built-in scores (02a) are still asked first. Removed with it: the unread module object `qEe` with its callerless preset resets, and the "Jump-Run DNA" import (its mailbox had no writer; the game is not part of this project).
- **Painted carrier to notes (TS-MOD-30/31):** `src/ts/forge/carrierNoteProjection.ts` (machine routes, Antonia's lines, the note plan; bound as `yK` in `src/forge/editor/05_machine_and_carrier_projection.js`), `carrierWindowPlans.ts` (Bert's and Cecilia's windows and voices) and `carrierReading.ts` (anchors, material, layers, curves). Removed with it: the CarrierLoopBody curves, their shadow probe and their modulation plan (formerly TS-MOD-18), which were computed for every Cecilia preview and read by nothing, and the file `04_signal_atoms_and_bodies.js`.
- **Resonance body (TS-MOD-32):** `src/ts/runtime/resonanceBody.ts` holds the exciter profiles of all wave-starter and particle presets as two tables and derives the drone body (field, timbre, modes) from the mycelium snapshot. Bound in `src/rhythm/02b_room_shell_and_playfield_handlers.js`.
- **Mycelium voices (TS-MOD-33):** `src/ts/runtime/myceliumVoices.ts` holds the empty mycelium snapshot and derives the drone modulation and the Myzel synth layer from it. Bound in `src/rhythm/02c_room_persistence_and_stage_shell.js`. Octave folding is one shared helper, `foldIntoRange` in `src/ts/core/numeric.ts`.
- **Particle traffic (TS-MOD-34):** `src/ts/runtime/particleTraffic.ts` decides when a particle sounds and how many sound at once: field clock, hit selection, grid clock (follows a tempo glide), due time, load limits. There is one fixed load policy; the crisis presets and their panel no longer exist. The root pitch hold under load is `holdRootUnderPressure` in `rootFollowCrisisPolicy.ts`.
- **Root-Follow material (TS-MOD-35):** `src/ts/runtime/rootFollowMaterial.ts` cuts a material loop into windows (clock, pitch glide, which piece sounds when); `renderRflMaterial` in `src/audio/03_rfl_transport_legacy.js` plays them when the resident worklet does not take the loop (impulse raster, cycles under a quarter second, worklet not ready). What is given up under load is in `rootFollowCrisisPolicy.ts`. There is one engine: the former worklet trial modes, the native hand-over and the event log are gone.
- **Root-Follow raster and scheduler (TS-MOD-37):** `src/ts/runtime/rootFollowRaster.ts` reads the impulse raster settings, finds the slot of a moment and says when the scheduler starts and looks again. `useRootFollowLoop` (`src/audio/03b_rfl_pattern_and_sample_playback.js`) is the one scheduler: one run per open gate, one stop per run. It reports `started` and `failed` to `rflLoopListeners`, which the session auditions use.
- **Particle sound (TS-MOD-36):** `src/ts/runtime/particleSound.ts` reads a stored sound selection (preset, sample or catalog entry) and gives the pitch of particles and waves. A particle has the same pitch with Quantize on and off; outside 40 to 2400 Hz it moves by whole octaves, so it stays in tune.
- **Room 3 resident excitation & topology engine (TS-MOD-42):** `src/ts/runtime/room3ResidentExcitation.ts` owns resident viewport projection, energy decay, ball proximity coupling, and 120 ms ripple / 110 ms sector cooldown excitation; `src/ts/runtime/room3TopologyEngine.ts` reuses its `Point2D` contract and owns topology physics, spatial effect/preset catalogs, aura overlaps (`computeAuraFalloff`), constellation gestalt, ball field probing, cluster detection, and snapshot assembly. Bound in `src/audio/entrophon/02c_entrophon_sample_loader_and_voices.js`.
- **Async sample ownership & particle tone planner (TS-MOD-43):** `src/ts/runtime/asyncSampleOwnership.ts` owns the generation-fenced LRU decoded-PCM cache (16 entries / 96 MiB), octave-folded sample anchor resolution, and Ω1-C / Ω1-D post-decode ownership guard; `src/ts/runtime/particleTonePlanner.ts` owns `CurveRingCache`, voice-pool live telemetry, admission guard, synth tone planning, dispatch runtime, P3C FX snapshot/routes, and elastic grain window/parameter math. Bound in `src/runtime/instrument/03_selection_and_recording_tools.js` and `src/audio/entrophon/02b_particle_fx_and_async_samples.js`.
- **World v1 storage & room registry/Commons simulation (TS-MOD-44):** `src/ts/runtime/worldV1Storage.ts` owns the `version: 1` world snapshot builder, identity matcher, and JSON round-trip codecs for `xensonar.worldNotes.v1` and `xensonar.worldFavorites.v1` (capped at 24); `src/ts/runtime/roomRegistryAndWorlds.ts` imports `worldV1Storage` and owns the 13-room registry (`TOP_NAV_ROOMS`), curated harmonic worlds, journeys, recommendations, Commons keymap, and Commons 2D field simulation. Bound in `src/runtime/instrument/06_rooms_and_lifecycle.js`.
- **Microtonal grid resolver & FX curves/audio taps (TS-MOD-45):** `src/ts/runtime/microtonalGridResolver.ts` owns single-step resolution (explicit silence for muted degrees vs. 10-cent-shifted Hz), visible grids, GRID-SHIFT-KBD-01 unshifted-anchor keyboard windows, and downward period extension across EDO, JI, and Bohlen–Pierce (`3/1`) tritaves; `src/ts/runtime/fxCurvesAndAudioTaps.ts` owns playfield loudness/decay/hue curves, waveshaper transfer curves (`RP`, `Tx`, `yZ`, `SZ`, `BZ`, `DZ`), PsychedelicSpiral defaults, and audio tap peak/RMS bottleneck forensics. Bound in `src/runtime/instrument/01_voice_gradients_and_effects.js`, `src/runtime/instrument/02_observation_and_sample_storage.js`, and `src/runtime/instrument/03_selection_and_recording_tools.js`.
- **Procedural spectral stamp library (TS-MOD-46):** `src/ts/runtime/spectralStampLibrary.ts` replaces 56 imperative 3-letter stamp generators (`VFe`..`WTe`) and catalog builders (`zf`, `qTe`, `QTe`, `UTe`) in `src/app/forge/03_spectral_grid_and_archives.js` with a declarative, typed acoustic recipe catalog backed by `spectralGridRaster.ts` (`Wb`).
- **Forge workspace state reducers (TS-MOD-47):** `src/ts/forge/forgeStateReducers.ts` consolidates material export normalization (`IDe`/`EDe`), stamp transform math (`OM`/`sU`/`BDe`..`zDe`), tool/erase-mode profiles (`morph`→`hardBrush` fallback), source-asset defaults, persisted view prefs, waveform mix, and viewport span math. Bound in `src/app/forge/05_forge_state_and_analysis.js`.
- **Carrier output routing & descriptor synthesis (TS-MOD-48):** `src/ts/forge/carrierOutputRouting.ts` owns rendered transfer identity/plans, carrier menu classification (`TK`), preview cache keying & machine gain/duration planners, carrier oscillator/curve/level DSP, energy-field seam descriptor reports, and pitch-body field synthesis (`VM`, `qB`, `QB`, `lje`, `HK`, `UB`, `uje`). Bound in `src/forge/editor/06_output_routing.js` while removing redundant `oze→aze→rze` alias chains.
- **Song structure (Wave / Lab):** `src/ts/wave/songStructure.ts` (compiled inside `js-019-xen-room-lab` immediately before `src/rooms/00_song_parts.js`, strict-checked by `tsconfig.wave.json`) is the single implementation for boundaries, letters and sections. Beside it: `meterMap.ts` (meter changes), `tonalMap.ts` (key per range, key distance), `partRelations.ts` (is a return the same or a variant, B′) and `partReturn.ts` (what a return refers to and what changed, `describePartReturn`; page only). The four factories `createSongStructure`, `createMeterMap`, `createTonalMap` and `createPartRelations` are serialized into the song-parts Blob Worker with `toString()`: everything they use at runtime must be inside them. How good the analysis is, is measured with `tools/meter_bench/` (see its README); run it before and after every change here.
- **IndexedDB catalog:** `XEN_IDB_CATALOG` (`src/ts/runtime/versionedStore.ts`) lists every database with its version, stores and desktop mirroring. `node tools/idb_inventory.cjs` derives the real schemas from the source; `tests/ts_audit_hardening.test.cjs` fails when the two differ, so a new database needs a catalog row.
- **Capability surface & binding audit (TS-MOD-49):** `src/ts/runtime/capabilityRegistry.ts` provides a reversible, zero-DOM `CapabilityRegistry` (`__XenRuntimeHygiene.capabilities()`) and `probeRuntimeEnvironment()` (`__XenRuntimeHygiene.environmentReport()`) backed by passive AudioWorklet/Blob-Worker load telemetry in `src/startup/02_runtime_hygiene.js`. Pure capabilities (`tuning.resolveStep`, `tuning.buildGrid`, `worlds.buildExportV1`, `forge.listProceduralStamps`, `room.handoff`, `runtime.probeEnvironment`) are directly discoverable and invocable by humans, tests, and future harnesses without forcing room rewrites. Run `node tools/binding_audit.cjs` (or `--json`) for an empirical inventory of global ownership, runtime hard-bindings, and room-vs-TS unbinding leverage.
- **Whole-app type check (TS-APP-01):** `tools/typecheck_app.cjs` (`npm run typecheck:app`, also in `npm test`) checks the main bundle and all rooms as one program. Calls from JavaScript into `__XenTs_*` modules must fit; `src/ts/tsBridge.d.ts` is generated from `source-manifest.json` (`--write-bridge` after adding a module). Other findings are counted per file in `tools/app_types/baseline.json` and may only go down. The list has been empty since 2026-12-29: every new finding fails the check. The check skips vendor diagnostics. The Xenpolar room keeps the historical exemption for diagnostics beyond missing names and typed calls. Its active implementation now lives in the manifest, while `tools/port_variante.cjs` writes the historical reference to `dist/`.
- **Structure map (TS-APP-02):** what the JavaScript passes around has a name in a `.d.ts` file next to the contracts of its area. The files hold types only; the build drops them and every JSDoc comment, so an annotation never changes `index.html`.
- **Unknown reads (TS-APP-03):** the whole-app check also measures how much it cannot see: the share of reads (`x.name`, `x[i]`, `x()`) on a value of type `any`. `tools/app_types/unknown_reads.json` holds the allowed share; it may only fall (`--write-baseline`), and `--unknown` lists the places with the most such reads. Lazy chunks are part of the program: `__xenLazyObject('key','X')` and `__xenLoadChunk('key')` have the type of the real chunk.

  | Area | File in `src/ts/` | Structures |
  | --- | --- | --- |
  | **Vocabulary** | `xen.d.ts` | short names (`Xen.…`) for everything below that several parts share |
  | React | `runtime/react.d.ts`, `runtime/props.d.ts` | elements, hooks, input events; shared state a component is given |
  | Live Room | `live/liveState.d.ts`, `live/entrophonLane.d.ts` | parameters (what is set) → graph (what sounds now): drones, mycelium, bodies, agents, waves; Entrophon lane |
  | Live Room, per frame | `live/liveFrame.d.ts` | what a function gets for one drawn frame, one sound, one settings panel |
  | Live Room, playing | `live/playfield.d.ts`, `live/gridTuning.d.ts` | finger → grid line or resident → voice, the Installation field; tunings and modes of the grid |
  | Live Room, output | `live/masterBus.d.ts`, `live/masterGraph.d.ts` | path to the loudspeaker, recording taps, output guard; Collective Memory, mastering, Myzel Post-FX |
  | Schwarmdeuter | `live/swarmTimbre.d.ts` | analysis of the swarm → settings of the sound |
  | Wave Starter worklet | `runtime/waveStarterReport.d.ts` | the report: loading, accepted and rendered voices, held gestures |
  | Melodic Loop | `melodic/composer.d.ts` | composer → tracks → notes |
  |  | `melodic/melodicRender.d.ts` | request → render cache and stems → sounding loop |
  |  | `melodic/melodicRoom.d.ts`, `melodic/composerGestures.d.ts` | life of a preview, projects, export, session; pointer and drags on the note grid |
  | Spectral Paint | `wave/spectralPaint.d.ts` | analysis → layout → session (layers, render) → stroke; harmony voices |
  | Wave Editor ↔ Spectral Paint | `wave/editorAndPaint.d.ts` | what the room gives the editor, what editor and paint use of each other, effect chain, stamps, the spectral core |
  | Wave Editor | `wave/waveEditor.d.ts`, `wave/waveStructure.d.ts`, `wave/wave.d.ts` | edit operation, rhythm steps (detected → grouped), band levels (measured → corrected), core and DSP API |
  | Wave Editor, meter and song | `wave/meterReading.d.ts`, `wave/songParts.d.ts` | how bars and tempo are found and what the Taktometer takes over; song parts, swap and shove in with their audio |
  | Drums | `live/drumMachine.d.ts` | grid (the same in Live Room and Melodic Loop), selection, live edit |
  | Clock of drums and bass | `live/rhythmScheduler.d.ts` | pressure → window → step → frame → sound; bass note |
  | Drum sound | `live/drumBodies.d.ts`, `live/drumRack.d.ts` | recipe → rendered hit → drum machine; effects of the drum bus |
  | Drum and bass voices | `live/voiceHost.d.ts` | hit or note → message → voice in the worklet; parameter curves, wave tables |
  | Library | `live/materialLibrary.d.ts`, `live/importReport.d.ts` | sound and beat entries, exported package; result of an import |
  | Wave Starter | `live/waveStarterVoice.d.ts`, `live/scheduledTone.d.ts`, `live/soundCore.d.ts` | attack → recipe → tones or sample; one scheduled tone and its Entrophon note; reservation in the C11 core |
  | Held notes | `live/holdGesture.d.ts`, `live/holdControl.d.ts` | press → gesture → pulses → session; what the held pointer moves |
  | Material Track | `live/materialPlayer.d.ts` | plan for the tempo → loop that sounds → next loop, prepared until its bar; way of a Nudge |
  | Root Follow Loop | `live/rootFollowLoop.d.ts`, `live/rootFollowVoices.d.ts` | window → planned notes → voices; Entrophon notes rendered in a worker |
  | Particles, residents | `live/particleVoice.d.ts` | hit → tones, sample or grains, plus the body; held samples |
  |  | `live/residentVoices.d.ts` | loops and particle tones inside the audio worklet |
  | Myzel sound | `live/myzelSound.d.ts` | field → spatial frame → constellation → controls → organs in the worklet |
  | Drone, grid queue, grid keyboard | `live/tonePath.d.ts` | nodes of the drone; hits that wait for their grid point; speed of playing |
  | Drone workbench | `live/droneWorkbench.d.ts` | the two standalone drones and their effects |
  | Sessions | `live/sessionStore.d.ts` | open work → saved palette → archive; active session (what sounds now); undo, deleting, rescue |
  | | `live/songPerformance.d.ts`, `live/mainRoomBridge.d.ts` | what a session contains: mix, layers, instruments and bass; settings of the room |
  | | `live/drumWorkspace.d.ts`, `live/bassSound.d.ts`, `live/equalizer.d.ts` | drum choice and EQ per kit; bass voice, grid and tuning; EQ curve |
  | Quick Rack, fills | `live/quickRack.d.ts`, `live/oneShotFills.d.ts` | tile → library entry, pitch grid of a tile; fill → source → prepared sound → voice |
  | Meta menu | `live/metaMenu.d.ts` | drag → target (order, lane, copy); preview of any library entry |
  | "Edit" on a tile | `live/editRoute.d.ts`, `forge/carrierField.d.ts` | origin → route → sent → collected; figure of continuous lines, stored and drawn |
  | DJ Mix Stage | `live/djStage.d.ts` | stage state, stored mixes, deck EQ |
  | Lane output | `live/laneChain.d.ts` | source → pitch → gain → pan → EQ → bus |
  | Recorders | `live/recording.d.ts`, `runtime/recorderState.d.ts` | phase, spill-over to disk, stem taps; what the recorder shows |
  | Long recordings | `runtime/longRecording.d.ts` | parts on disk → WAV writer |
  | Instruments | `live/synthRegistry.d.ts` | registry of instruments and plug-ins |
  | Spectral Forge | `forge/forgeWorkspace.d.ts` | the whole store: picture, tools, stamps, carrier, what came in and what leaves |
  | | `forge/forgeState.d.ts`, `forge/previewMachine.d.ts`, `forge/labState.d.ts` | source → figure → preview, Navigator selection; preview phases; Lab panels |
  | Donor → carrier | `forge/donorTimbreAtlas.ts`, `forge/carrierBinding.d.ts` | donor anchors → measured atoms → cells; carrier slots; cells chosen per slot |
  | Import Audio | `forge/materialIntake.d.ts` | source → mask → target → shipment; microphone |
  | Donor workshop | `forge/dualDonor.d.ts`, `forge/embodimentReport.d.ts` | two donors, regions, blend, session; what each step of the sound loses |
  | Hearing, labs | `forge/hearing.d.ts`, `forge/synthLabs.d.ts` | hearing modes of a figure; Fractalia and Emilia labs, forge voices |
  | Forge projects | `forge/projectSnapshot.d.ts` | saved projects and undo snapshots |
  | Nodal | `nodal/instrument.d.ts`, `nodal/nodalVoice.d.ts` | instrument → nodes, edges, material, articulation; sounding voice, hold capture |
  | Nodal kernel | `nodal/nodalPlan.d.ts` | compiled instrument (programs, couplings, bands) → voice options → voice |
  | Nodal player | `nodal/player.d.ts`, `nodal/playerMessages.d.ts` | note → three permissions → handle of the sounding note; messages to and from the audio thread |
  |  | `nodal/preparation.d.ts`, `nodal/holdPcmTrial.d.ts` | pitches and envelopes computed ahead; held notes from prepared audio |
  | Nodal surface | `nodal/surface.d.ts`, `nodal/installation.d.ts` | lanes, chosen instrument, held notes, routes; residents of the Installation as an instrument |
  | Nodal instruments | `nodal/library.d.ts`, `nodal/soundDesigner.d.ts`, `nodal/emiliaWeave.d.ts` | library entry and file; draft in the Sound Designer; voice data of Emilia Weave |
  | Nodal in the Melodic Loop | `nodal/melodicNotes.d.ts` | sources and notes of a playback |
  | Multitrack | `multitrack/multitrack.d.ts` | project → tracks → clips |
  | Package Station | `runtime/packageFormat.d.ts`, `runtime/packageStation.d.ts`, `runtime/desktopLibrary.d.ts` | .xenpack file; export plan, import, rollback, inventory; desktop folder and its sync |
  | Import of JSON packages | `runtime/workspaceImport.d.ts`, `runtime/assetContract.d.ts` | journal, import plan; references to audio |
  | Storage | `runtime/recordStore.d.ts` | donors, samples and workspaces in the browser databases |
  | Jobs | `runtime/job.d.ts` | signal, check, progress; worker job; field compile request |

  Extra fields the app puts on browser objects (`AudioBufferSourceNode.__fade` …) are listed in `tools/app_types/globals.d.ts`.
- **Shadow validation:** Room boundaries compare live data with the TypeScript contracts and record the result without changing it. Read it in DevTools with `__XenRuntimeHygiene.boundaryShadow()`. The main bundle is a module: a name that other code reads through `globalThis` must be assigned there explicitly.
- **Package Station / Eye:** Export/import user workspaces as `.xenpack` archives, inspect stored assets, and delete selectively while protecting referenced/shared assets.
- **Visual & Diagnostic Adapters:** Startup diagnostics, Power Trace, Spectral Visuals, LCR Collector, Sound Path Inspector. Keep read-only diagnostics strictly out of the audio hot path.

---

## Checks & Balances Governance (`npm run check:arch`)

To keep refactoring disciplined and prevent architectural drift, `tools/arch_check.cjs` runs five independent automated auditors:

1. **Runtime Safety Auditor** — zero unguarded `ResizeObserver`/`IntersectionObserver`/`MutationObserver` `.observe()` calls, zero unguarded chained `getContext('2d').` dereferences, zero unguarded `JSON.parse(localStorage|sessionStorage.getItem(...))` calls, and zero invalid `exponentialRampToValueAtTime(0, ...)` calls across `src/`.
2. **Scope & Manifest Integrity Auditor** — validates every file in `source-manifest.json`, catches IIFE scope leaks in room chunks, and prevents esbuild `*2` shadowed symbol renames in `index.html`.
3. **Monolith Size-Budget Auditor** — enforces a **global non-vendor ceiling (<= 195 KB)** across the entire `src/` tree plus strict <= 185 KB ceilings on all decomposed rooms, Wave Editor UI, Multitrack, audio, rhythm, mix, and timing modules.
4. **Compact Delivery Budget Auditor** — verifies the compiled single-file `index.html` stays compact under its delivery budget.
5. **International Onboarding & Clean-UI Auditor** — keeps onboarding docs synchronized with the modular layout and guards cleaned core modules against residual German UI/error strings.

---

## Navigating the Codebase

- `docs/HOTSPOTS.json` maps key entry points to source files.
- `docs/SOURCE_TREE_STATUS.json` records provenance per source file.
- `CONTRIBUTING.md` includes a **Legacy Symbol Glossary** mapping historical short identifiers (`P`, `u`, `pe`, `Vt`, `xt`, `QGe`, etc.) to their semantic roles.
- Tests that inspect multi-file room/subsystem sections load them via `tests/helpers/load_section.cjs` (`readLabRoom()`, `readCanonicalRoom()`, `readNodalRoom()`, `readNodalAudioRuntime()`, `readMyzel()`, `readSpaintMain()`, `readWaveUiMain()`, `readVoiceAndRfl()`, `readBassAndRack()`, `readEntrophonBackend()`, `readRflTransport()`, `readForgeBootTools()`, `readLiveVoiceRuntime()`, `readQuickMenuCore()`, `readTimingAndAdmission()`, `readMultitrackRoom()`, `readPsyLabRoom()`, `readForgeHearingUi()`, `readDjMixStage()`, `readLiveDrumBodies()`, `readDrumScheduler()`).
- Before editing the large main bundle (`js-010-main-bundle`), trace the full caller and subscriber chain — React hooks and parameter owners can span multiple files in the same manifest section.

---

## Audio Lifecycle & Runtime Caveats

- `AudioContext`, `OfflineAudioContext`, `DelayNode`, `GainNode`, `AudioParam`, real-time clocks, scheduled events, and React mount/unmount all have **independent lifecycles**.
- Avoid allocating new timers on every render, leaking duplicate subscribers, or losing transient audio state across room switches.
- **Firefox ramp caveat:** Firefox has a documented `AudioParam` curve/ramp regression — always verify audible transitions rather than relying on JS syntax checks alone.
- **Guard DOM Observers:** Every `ResizeObserver` / `IntersectionObserver` `.observe()` call must validate `typeof ...Observer === 'function'` and `target instanceof Element` (or use `__xenObserveElement` / `__xenObserveResize` from `src/startup/02_runtime_hygiene.js`; enforced by `npm run check:arch`).

---

## Caution Around DUB03 & Parameter Throttling

- **DUB03 (`function __xenDrumEchoTimes`):** Base time runs in `bar * ratio` or free ms (`feel = ... * bar / 32`, L/R rate, first-tap offset, clamped to 3.9 s). The segment grid is read live from `__mlSharedDrumMachine` (fallback: uniform 16). Any future global odd-meter model must functionally test `bar = __xenDrumEchoStep() * 16`. The parallel DUB02 feature retains its own modes and timing contract.
- **`__xenNParamsPublish`:** Throttles UI/persistence updates to ~80 ms while audio `AudioParam` writes remain immediate. Verify the actual `updateNParams` call site and state owner before changing throttling semantics.
