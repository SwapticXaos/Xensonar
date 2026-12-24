# Architecture & Source Walkthrough

## Application Delivery Format

XenSonar ships as **a single, self-contained, offline-capable `index.html`**, assembled from `source-manifest.json` + `src/**` + `styles/**` via `node tools/build.cjs` (byte-identical to `python3 tools/build.py`; verified with `--check` in CI).

- All CSS layers (`styles/areas/`) and script sections (`src/`) are stitched into `src/index.template.html` and minified with `esbuild 0.25.10` (`tools/minify.cjs`).
- **Zero external `<script src>` dependencies**: everything works offline, including via `file://`.
- Heavy studio rooms (Material Forge, Melodic Loop, Nodal Center, Psy Lab, Multitrack) and offline DSP engines are embedded as lazy `<script type="application/x-xensonar-room">` / `<script type="application/x-xensonar-function">` payloads and parsed on first entry.
- Because `tools/minify.cjs` compacts the final HTML, clean multi-line formatting and documentation comments in `src/` carry **zero runtime or bundle-size penalty**.

---

## System Components

- **Main Room / Live Performance (Room I):** Microtonal grid playfield, Keyboard, Particles, Wave Starter, Drone, Drums, Bass, Timing, Routing, Volume/Pan/EQ, and Master/Mix bus.
- **Rhythm Engine & Live Stage (`src/rhythm/`):** Shared Main Room transport with beat/bar clocks; Drum Pattern Manager is the active owner (separate from legacy drum helpers). Dub Echo builds on the **active** Drum Rack. The core stage file is split into:
  - `src/rhythm/02_bass_and_rack.js` — Bass synth/clip player, Drum Echo DSP/UI, Drum Global EQ, and Drum Rack.
  - `src/rhythm/02a_session_power_and_room_shell.js` — Session recording contour, Quiet Core Power, traffic/wake guards, and room playfield entry.
  - `src/rhythm/liveTempoMap.js` — Beat-to-audio-time mapping shared by the rhythm scheduler, Root Follow and Hold.
  - `src/rhythm/02b_room_shell_and_playfield_handlers.js` & `02c_room_persistence_and_stage_shell.js` — `__XenRoomErrorBoundary`, constellation/playfield gesture handlers, active-room/scroll persistence, and Main Room stage shell layout.
- **Voice Ownership, Live Voice Runtime, Entrophon & Root Follow Loop (`src/audio/`):**
  - `src/audio/01_voice_and_rfl_ownership.js` — Active voice ownership, material voice mix/pitch/pan binding, and LRF52 primary routing.
  - `src/audio/materialPackage.js` — Material export metadata, tempo policy, and registration into the material library.
  - `src/audio/01b_material_library_and_rfl_bank.js` — Material library events/hydration, Starter Native runtime, and parallel RFL bank runtime.
  - `src/audio/entrophon/02_worklet_and_voice_backend.js`, `02b_particle_fx_and_async_samples.js` & `02c_entrophon_sample_loader_and_voices.js` — Entrophon AudioWorklet processor & voice backend, paired with the `ML` LRU stem cache, P3C Particle FX snapshots, async sample ownership guards, and sample loader/voice playback builders.
  - `src/audio/03_rfl_transport_legacy.js` & `03b_rfl_pattern_and_sample_playback.js` — RFL transport scheduling, fast synth reconnect, master recorder hook, and live tempo-warped pattern/sample playback.
  - `src/app/forge/02_boot_and_workspace_tools.js`, `02a_builtin_composition_scores.js` & `02b_workspace_pattern_and_bass_tools.js` — Forge boot/dirty-raster/sample-anchor helpers, built-in 31-EDO Jazz / 12-EDO Jazz / Baroque JI composition scores, and melodic/bass pattern & atomic workspace persistence tools.
  - `src/audio/05_live_voice_runtime.js`, `05ab_wave_starter_sample_preview_and_synth.js` & `05b_wave_starter_attack_and_direct_synth.js` — Live voice pool/admission, sample preview owner, granular scheduling clock, wave-starter synth presets, and Hold composite integrity, paired with P3C Wave FX, attack congestion budgets, and Direct Synth / PsyLab / Thunder lanes.
  - `src/mix/03_quick_menu__before_eq-core.js`, `03b_one_shot_assignments_and_worker.js`, `03_quick_menu__after_eq-core__after_eq-ui.js` & `03c_quick_dock_and_mute_controls.js` — Quick Rack preset catalog, nudge feedback, One-Shot Fill worker, Loop Rack bar editor, and draggable floating QuickDock / mute controls.
  - `src/runtime/instrument/05_timing_and_admission.js`, `05a_resident_raw_cache_and_grain_sync.js`, `05b_recipe_zip_and_export_runtime.js`, `09_monitoring_and_manual_patterns.js` & `09a_drone_controls_and_master_recorder_rack.js` — Voice admission control, resident raw PCM cache / grain sync, recipe/EQ ZIP export, monitoring/hotkeys/tempo ramp, and drone controls + Master Recorder rack.
  - *Audio Material* plays granularly via the resident AudioWorklet (fragment profile prepared in a classic Worker so `file://` works offline).
  - *Melodic Loop* arrives as a note plan and is **synthesized directly**: factory synths as oscillator voices, Nodal via the live Nodal player, Entrophon via per-note C11 rendering at the followed pitch (`src/audio/rfl/03_nodal_direct.js`, `04_entrophon_direct.js`). Only raw audio blocks inside a Melodic Loop remain granular (hybrid path). Offline pre-rendering is only used for custom instruments.
- **Sound Generators & Microtonal Tuning:** Nodal Center, SpectralForge / Material Forge, Donor Workshop (Timbre & Material, Rich Transfer Phrase/Spectral, Dual Donor), Fractalia, Emilia, Forge Voices, Root Follow, and microtonal grid systems. **Never assume 12-EDO globally.**
- **Material Forge UI Decomposition (`js-019-xen-room-lab`):**
  - `src/rooms/01b_lab_forge_voices.js` — Forge Voices harmonic synthesis DSP & voice editor panel.
  - `src/rooms/lab.js` — IIFE entry, scroll navigation, and room visibility context.
  - `src/rooms/02b_lab_spectral_canvas_and_tools.js` & `02b2_lab_canvas_viewport_and_renderer.js` — SpectralForge paint tools and stamp gallery, paired with viewport projection, stamp boundary, main interactive canvas renderer (`r4e`), and overlays.
  - `src/rooms/02c_lab_raw_audio_and_intake.js` — Microphone capture, raw audio import/trimming, and donor intake flows.
  - `src/rooms/02d_lab_workspace_and_hearing.js` — Workspace layout, base hearing controls, donor selector, and carrier/melodic integration.
  - `src/rooms/02e_lab_donor_v2_analysis.js` — Carrier/Donor V2 skeleton, continuity, and binding analysis.
  - `src/rooms/02f_lab_synthetic_forge_room.js` — Synthetic Forge room shell, pitch header state, spectrogram preview, and main workspace host.
  - `src/rooms/03_lab_donor_workshop_panels.js` — Donor Workshop spectrogram/heatmap visuals, Carrier miniatures, Gestalt/Material/Cecilia panels, expert controls, and output card.
  - `src/rooms/04_lab_dual_donor_workbench.js` — Dual Donor A+B Assembly workbench, spectrum region editor, numeric marking, and session import/export.
  - `src/rooms/05_lab_donor_workshop_dialog.js` — 4-mode Donor Workshop dialog shell, Workshop launcher, hearing-mode wrapper (`QGe`), and chunk exports.
  - `src/forge/rich_transfer/01_rich_transfer_dsp.js` & `02_rich_transfer_ui.js` — Phrase Retune & Stereo Spectral Passage Implant DSP and UI.
- **Melodic Loop / Canonical Room Decomposition (`js-018-xen-room-canonical`):**
  - `src/rooms/canonical.js` — IIFE entry, live panning, Note Clips (`__mlNoteClip`), transport controls, and library hydration.
  - `src/rooms/03_canonical_melodic_samples_and_export.js` & `03b_canonical_preview_audition_and_export.js` — Melodic sample slicing/warp/image import, paired with loop/source preview audition lifecycle and offline mixdown/WAV export.
  - `src/rooms/04_canonical_melodic_editors_and_panels.js` — Track, scale, expression, and clip parameter editors.
  - `src/rooms/05_canonical_melodic_composer_and_canvas.js` & `05b_canonical_melodic_canvas_and_editor.js` — Canonical melodic composer panels paired with the interactive piano-roll/microtonal canvas renderer, lane editing, and audio-paint helpers.
  - `src/rooms/06_canonical_room_controller.js` — Room controller shell, Forge carrier transfer handoff (`__f334CreateTransfer`), and chunk export.
- **Nodal Center Decomposition (`js-020-xen-room-nodal`):**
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
    - `src/post-oct/015d-xen-wave-ui-transfer-and-analysis-w01.js` — Send popover, audio preview, WAV/FLAC/Multitrack export, Pitch/Time stretch, and Detail Repair.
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
  - **Psy Lab Room (`js-020c-xen-room-psylab`, `src/ts/psylab/`):**
    - Full subsystem map, ownership matrix, and semantic unit invariants: `docs/PSYLAB_ARCHITECTURE.md`.
    - Semantic TypeScript contracts (`src/ts/psylab/psylabContracts.ts` + `src/ts/psylab/psylab.d.ts`, verified via `npm run typecheck:psylab` / `tsconfig.psylab.json`) enforce branded units (`FrequencyHz`, `Cents`, `AudioSeconds`, `Milliseconds`, `NormalizedUnit`, `MidiVelocity`, `TempoBpm`, `PsyParamIndex`, `PsyPatchId`) and patch/metronome/voice-trigger/bounce validation (`__XenPsyLabContracts`).
    - Split into two sequential room modules:
      - `src/post-oct/034-xen-room-psylab.js` — 56-parameter AudioWorklet DSP engine (`xen-psylab-v1`), `PsyEngine`, factory presets, persistence, `LiveHost`, and `Metronome`.
      - `src/post-oct/034b-xen-room-psylab-ui.js` — Scoped CSS, `PsySlider`, Mandala canvas renderer, playfield geometry, `XenPsyLabRoom`, and frozen room API export.
- **Recording / Export:** Long Master Recording with chunked temporary audio storage, WAV/FLAC export, and safety fallback. Distinct from Package Station backups.
- **Persistence:** Sessions, drum beats, instruments, EQs, and assets each have dedicated state owners across `localStorage`, IndexedDB, and OPFS. Always read JSON storage via `__xenSafeReadJsonStorage` or a guarded `try/catch`.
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
- Tests that inspect multi-file room/subsystem sections load them via `tests/helpers/load_section.cjs` (`readLabRoom()`, `readCanonicalRoom()`, `readNodalRoom()`, `readSpaintMain()`, `readWaveUiMain()`, `readVoiceAndRfl()`, `readBassAndRack()`, `readEntrophonBackend()`, `readRflTransport()`, `readForgeBootTools()`, `readLiveVoiceRuntime()`, `readQuickMenuCore()`, `readTimingAndAdmission()`, `readMultitrackRoom()`, `readPsyLabRoom()`).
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
