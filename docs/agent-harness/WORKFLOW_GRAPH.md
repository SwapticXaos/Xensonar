# XenSonar — Musical Workflow Graph & Operational Dependencies (Phase I)

This document maps how verified capabilities in `capabilities.json` connect across rooms, data contracts, event buses, and IndexedDB stores to form real musical workflows.

> **Edge Labels**
> - `DIRECT` — Already callable programmatically via `globalThis` or pure module functions.
> - `ADAPTER` — Logic is headless/decoupled, but currently lexical inside `js-010-main-bundle` or a lazy room chunk.
> - `UI-BOUND` — Currently requires mounted React UI controls, hooks, or canvas pointer/key events.
> - `AUDIO-GESTURE` — Requires browser user-gesture unlock of `AudioContext` for real-time sound (offline PCM/WAV synthesis and analysis do not).

---

## 1. Macro Room & Artifact Topology

```mermaid
flowchart LR
  subgraph TUNE["Microtonal Tuning & Scales"]
    SCL["Scala .scl Import\n(__xenScalaImport) [ADAPTER]"]
    MODE["User Modes\n(addUserMode / project) [ADAPTER]"]
    GRID["Live Grid API\n(__XenLiveGrid) [DIRECT]"]
  end

  subgraph R1["Room I · Live Room"]
    LIVE["Playfield / Keyboard / Particles /\nWave Starter / Drone [UI-BOUND]"]
    TEMPO["Live Tempo Map\n(__XenLiveTempo) [ADAPTER]"]
    DRUM["Drums + EQ + DUB03 Echo\n(__mlSharedDrumMachine) [ADAPTER]"]
    BASS["Bass DAW + Bass Grid\n(bassDawTools / __XenBassGrid) [ADAPTER]"]
    RFL["Root Follow Loop +\nHold Engine [UI-BOUND / DIRECT]"]
    MAT["Material Track\n(__xenParallelMaterialRuntime) [UI-BOUND]"]
    MIX["Mixing Desk / Pan / EQ / BassDuck\n(__XenMixingDesk / __XenBassDuck) [DIRECT]"]
  end

  subgraph R2["Room II · Material Forge"]
    FORGE["SpectralForge Canvas +\n56 Stamps (pe / __XenForgeStampLibrary)"]
    DONOR["Donor Library +\nRich Transfer (__XenDonorAccess) [DIRECT]"]
    CARRIER["Carrier Projection & Render\n(oze / gze / cS) [ADAPTER]"]
    ML["Melodic Loop Composer\n(__XenMelodicCompact) [UI-BOUND]"]
  end

  subgraph WAVE["Wave Editor & Analysis"]
    WCORE["Wave Core PCM\n(__XenWaveCoreW01) [DIRECT]"]
    WDSP["FX / Repair / Structure DSP\n(__XenWaveDSPW01) [DIRECT]"]
    SPAINT["Spectral Paint +\nMaterial Graph (__XenMaterialStore)"]
    PARTS["Song Structure / Taktometer /\nMeter & Tonal Map [ADAPTER]"]
  end

  subgraph R34["Rooms III & IV · Nodal / PsyLab"]
    NODAL["Nodal Backend & Worklet\n(XenSonarNodalBackend) [DIRECT]"]
    PSY["Psy Lab 56-Param Synth & FX\n(PsyEngine / fxRender) [ADAPTER]"]
  end

  subgraph REC["Recording, Multitrack (Room V) & Backup"]
    MREC["Master Recorder\n(RAM <=15m / Disk <=2h) [UI-BOUND]"]
    SREC["Stem Recorder\n(__XenStemRecorder) [DIRECT]"]
    INBOX["Multitrack Inbox\n(__XenMultitrackInbox) [DIRECT]"]
    RT["Wave Round-Trip\n(__XenMultitrackRoundTrip) [DIRECT]"]
    MT["Multitrack Timeline & Mixdown\n(Room V) [UI-BOUND]"]
    SESS["V2 Session Store\n(__XenMetaSessions) [ADAPTER]"]
    PACK["Package Station v4 (.xenpack)\n(__XenPackageStation4) [DIRECT]"]
  end

  SCL --> GRID
  MODE --> GRID
  GRID --> LIVE
  GRID --> WAVE
  GRID --> ML
  GRID --> PSY

  TEMPO --> DRUM
  TEMPO --> BASS
  TEMPO --> RFL
  TEMPO --> MAT

  FORGE --> CARRIER
  DONOR --> CARRIER
  CARRIER -->|"WAV via __XenDataContractsV1"| MAT
  CARRIER -->|"Pink-lane note plan"| ML
  CARRIER -->|"WAV / PCM"| INBOX
  ML -->|"Direct Synth (Factory/Nodal/Entrophon)"| RFL
  ML -->|"WAV Mixdown"| MAT

  NODAL -->|"nodal:* preset"| ML
  NODAL -->|"Direct RFL synthesis"| RFL
  NODAL -->|"Resident excitation"| LIVE
  PSY -->|"LiveHost lane"| LIVE
  PSY -->|"fxBus / fxRender"| MT

  LIVE --> MIX
  DRUM --> MIX
  BASS --> MIX
  RFL --> MIX
  MAT --> MIX

  MIX --> MREC
  MIX --> SREC
  MREC -->|"Take WAV/FLAC"| WCORE
  MREC -->|"Take"| INBOX
  SREC -->|"Separate Stems"| INBOX
  INBOX --> MT
  MT <-->|"Atomic Clip Edit"| RT
  RT <--> WCORE
  WCORE --> WDSP
  WCORE --> SPAINT
  WCORE --> PARTS
  WCORE -->|"__XenDonorAccess.save()"| DONOR
  WCORE -->|"__registerDurableMaterial()"| MAT

  R1 --> SESS
  SESS --> PACK
  INBOX --> PACK
  DONOR --> PACK
```

---

## 2. Core End-to-End Musical Workflow Chains

### Workflow A — Microtonal Tuning & Live Stage Preparation
**Goal:** Establish a non-12-EDO harmonic world, tempo, rhythm, and bass foundation before performing or recording.

1. `tuning.scala.import_export` (`__xenScalaImport`) *(optional, `ADAPTER`)* — Import a custom `.scl` scale.
2. `tuning.user_modes.workbench` (`addUserMode`) *(optional, `ADAPTER`)* — Define and project a custom scale mode.
3. `tuning.live_grid.inspect_and_set` (`__XenLiveGrid.set({ tuning, mode, rootHz })`, `DIRECT`) — Activate the tuning system (e.g. `31edo`, `bohlen-pierce`, `ji`) and root Hz in the Live Room.
4. `rhythm.tempo_map.live_clock_and_ramps` (`__XenLiveTempo.sync` / `request`, `ADAPTER`) — Anchor tempo or schedule a smooth multi-beat tempo ramp.
5. `rhythm.drums.pattern_manager_and_eq` (`__mlSharedDrumMachine.choosePreset` + `normalizeDrumPatternState`, `ADAPTER`) — Select or author a beat and 360-point per-lane EQ.
6. `rhythm.drums.dub_echo` (`__xenDrumEchoTimes` / `__xenDrumEchoThrow`, `ADAPTER`) — Set tempo-synced DUB03 echo ratios (`<= 3.9 s`).
7. `rhythm.bass.daw_transforms_and_grid` (`bassDawTools.*` -> `__xenBassSessionClipInstall`, `ADAPTER`) — Transform/install a bass clip and configure `__XenBassDuck.set({ depth, release })` (`DIRECT`).
8. `persistence.sessions.v2_meta_store` (`__XenMetaSessions`, `ADAPTER`) — Checkpoint the entire Live Room setup.

**Current Agent Readiness:** Steps 3 and Bass Ducking are `DIRECT` today; steps 1, 2, 4–8 become fully agent-callable with a thin Tier-2 facade (zero UI decoupling required).

---

### Workflow B — Spectral Figure Creation & Carrier Resynthesis → Material Track / Melodic Loop
**Goal:** Paint or stamp a spectral gesture, audition/resynthesize it through a carrier machine or audio donor, and deliver it to Room I or Melodic Loop.

1. `forge.stamp_library.builtin_and_custom` (`buildBuiltinSpectralStampCatalog` / `__XenForgeStampLibrary`, `DIRECT`) — Select one of 56 procedural spectral stamps or a user custom stamp.
2. `forge.workspace.state_and_tools` (`pe.getState()` + `spectralGridRaster.ts`, `ADAPTER`) — Configure bar length/guide markers (`updateMaterialExport`) and stamp/rasterize energy onto the spectral grid.
3. `forge.donor.library_and_rich_transfer` (`__XenDonorAccess.load(id)` / `createRichTransferDSP()`, `DIRECT`) *(optional)* — Load a donor audio source or run Phrase Retune / Stereo Spectral Passage Implant.
4. `forge.carrier.projection_and_output_routing` (`oze` -> `Pze` -> `gze` / `cS` / `__xenCompileCarrierGeometry`, `ADAPTER`) — Choose carrier machine (`branch-a-line-traffic` Antonia, `branch-b573-synth-window` Bert, `branch-c-interval-body` Cecilia, `harmonic-xplore-direct-carrier`, `raw-darkpsy-oscillator`, `spektral-synthese-body`, `emilia`, `fractalia-self-carrier`) and render audio or compile a polyphonic note plan.
5. **Branch 1 (Audio Material):** `material.library.register_and_validate` (`validateMaterialPackage` -> `__registerDurableMaterial`, `ADAPTER`) — Register contract-bound WAV into `xensonar-material-library` for Material Track or RFL granular playback.
6. **Branch 2 (Structured Microtonal Score):** Emit `carrierIntegralMelodicPinkExport` (`UI-BOUND` chooser) or write directly via `forge.melodic_loop.composer_and_storage` (`__XenMelodicCompact`) into Melodic Loop (`canonical`).
7. **Branch 3 (Multitrack Stem):** `multitrack.inbox.ingest_and_tempo_detect` (`__XenMultitrackInbox.send`, `DIRECT`) — Queue rendered PCM directly into Room V.

**Current Agent Readiness:** Fully headless end-to-end once Tier-2 adapters expose `pe`, `oze`/`gze`/`cS`, and `__registerDurableMaterial`.

---

### Workflow C — Melodic Loop + Nodal / Entrophon → Root Follow Loop Direct Synthesis
**Goal:** Play a multi-track microtonal composition that continuously tracks live root-note changes without granular stretching artifacts.

1. `nodal.backend.model_synthesis_and_installation` (`XenSonarNodalBackend`, `DIRECT`) — Select or configure a `nodal:*` physical/modal patch.
2. `forge.melodic_loop.composer_and_storage` (`melodicPhraseBuilders.ts` + `__XenMelodicCompact`, `ADAPTER` / `UI-BOUND`) — Author a microtonal note plan using factory synths, `nodal:*`, or Entrophon tracks.
3. `rfl.scheduler_and_direct_synthesis` (`useRootFollowLoop`, `UI-BOUND` activation; `__XenRflNodalDirect` / `__XenRflEntrophonDirect`, `DIRECT` diagnostics) — Activate in RFL bank; `useRootFollowLoop` bypasses offline pre-render and synthesizes notes directly at the live followed root pitch (with 1-cent live retuning on root shifts).
4. `rfl.hold_engine_and_thunder_patterns` (`__XenHoldPatternPlan`, `__XenHoldInterval`, `DIRECT`) — Layer Thunder Mode arpeggio/hold patterns synchronized to the same `LiveTempoMap`.

---

### Workflow D — Live Stem Capture → Song Structure / Taktometer Analysis → Wave Editor Repair → Donor Feedback Loop
**Goal:** Record a live jam as separated stems, analyze musical form and bar structure, clean/edit audio, and feed a slice back into SpectralForge as a new Donor.

1. `recording.stems.parallel_capture_to_multitrack` (`__XenStemRecorder.configure({ split: 'role', tap: 'post' })` -> `start()` -> `stop()`, `DIRECT` + `AUDIO-GESTURE`) — Record isolated `Instruments`, `Drone`, `Rhythm`, and `Space` stems (up to 5 min) and deliver to `__XenMultitrackInbox`.
2. `wave.analysis.song_structure_taktometer_and_tonal_map` (`00_song_parts.js` `analyze()` + `songStructure.ts` / `meterMap.ts` / `tonalMap.ts`, `ADAPTER` after loading `lab` chunk) — Detect section boundaries (`A`, `B`, `B'`), meter changes, Taktometer bar/count readings, and tonal key map.
3. `wave.core.pcm_document_editing` (`__XenWaveCoreW01.create` / `edit` / `smartSpliceSeam` / `loudness`, `DIRECT`) — Trim to Taktometer bar boundaries with seamless loop splicing and measure BS.1770 LUFS / True Peak.
4. `wave.dsp.fx_repair_and_structure_transfer` (`__XenWaveDSPW01` / `__XenWaveRepairDSP` / `__XenWaveOfflineEQ`, `DIRECT`) — Run offline declip/declick/dehum/denoise or stereo FX chain.
5. **Feedback into Forge:** `forge.donor.library_and_rich_transfer` (`__XenDonorAccess.save(name, { channels, sampleRate, label })`, `DIRECT`) — Promote the edited PCM region into the Donor Library for SpectralForge resynthesis.

**Current Agent Readiness:** Steps 1, 3, 4, and 5 are **already `DIRECT` globals today**! Step 2 only needs lazy chunk loading + thin export of `analyze()`.

---

### Workflow E — Multitrack Arrangement & Scoped Wave Editor Round-Trip
**Goal:** Assemble clips from multiple rooms into a multi-track song, repair/paint a single clip without clobbering the arrangement, and export a mastered mix.

1. `multitrack.inbox.ingest_and_tempo_detect` (`__XenMultitrackInbox.send` / `sendBlob`, `DIRECT`) — Collect clips from Live Stems, SpectralForge, Drum/Bass bounces, or Wave Editor.
2. `multitrack.timeline.arrangement_and_mixdown` (`UI-BOUND` timeline; `xensonar-multitrack-v1` IDB store) — Arrange clips on tracks, apply fades, track EQ/FX, Spiral/Psy Lab sends, breakpoint automation, and Master Strip.
3. `multitrack.roundtrip.wave_editor_clip_edit` (`__XenMultitrackRoundTrip.open` -> Wave Editor / Spectral Paint edit -> `apply`, `DIRECT` protocol + `UI-BOUND` editor) — Edit one clip atomically with Material Graph recipe persistence (`__XenMaterialStore`) and conflict checking (`clipIdentity`).
4. `multitrack.timeline.arrangement_and_mixdown` (`UI-BOUND`) — Render offline LUFS-normalized stereo WAV mixdown or ZIP stem bundle.

---

### Workflow F — Workspace Audit, Storage Optimization & `.xenpack` Archival
**Goal:** Verify data integrity across all 23 IndexedDB databases, reclaim orphan bytes, and export a portable backup.

1. `infra.runtime.lazy_loader_room_bus_and_shadow` (`__XenRuntimeHygiene.boundaryShadow()`, `XEN_IDB_CATALOG`, `estimateStorageHeadroom()`, `DIRECT`) — Verify zero contract drift and check storage quota pressure.
2. `persistence.package_station.xenpack_archive` (`__XenPackageStation4.catalogue()`, `optimizeStorage()`, `DIRECT`) — Inspect stored workspace categories and prune orphaned assets/stale spools.
3. `persistence.package_station.xenpack_archive` (`__XenPackageStation4.prepare(...)` -> `verify(file)`, `DIRECT`) — Create and verify a complete or selectively scoped `.xenpack` v4 binary archive.

---

## 3. Shared Preconditions & Bottlenecks for Agent Automation

| Constraint | Affected Domains | Empirical Cause | Mitigation Path (Phase II) |
| :--- | :--- | :--- | :--- |
| **Web Audio User Gesture** | Live Room, RFL, Drums, Bass, Nodal, PsyLab, Master/Stem Recorders | Browser autoplay policy suspends `AudioContext` until first user click/key gesture. | Offline DSP/synthesis/analysis/arrangement runs headlessly; live playback requires one initial user unlock gesture. |
| **Lazy Room Compilation** | Forge UI (`lab`), Melodic (`canonical`), Nodal (`nodal`), PsyLab (`psylab`), Multitrack (`multitrack`), XenPolar (`xenpolar`), Wave UI/Spaint | Deferred `<script type="application/x-xensonar-room">` payloads stay unparsed until visited or loaded via `__XenLazyLoader.loadRoom(id)`. | Agents must call `window.__XenLazyLoader.loadRoom(id)` / `loadChunk(id)` before accessing room exports, and use `__XenRoomBus.deliver()` for async handoffs. |
| **Bundle-Lexical Encapsulation** | `__XenMainRoomSessionBridge`, `__XenLiveTempo`, `__mlSharedDrumMachine`, `__XenBassGrid`, `pe`, `oze`/`cS`, `__registerDurableMaterial`, `__XenMetaSessions` | Main bundle (`js-010-main-bundle`) intentionally avoids leaking symbols to `globalThis` (enforced by `Scope & Manifest Integrity Auditor`). | Expose a single intentional, frozen `window.__XenAgentHarness` facade rather than scattering ad-hoc globals. |
| **React Hook / Dialog Coupling** | Live playfield triggers, `useRootFollowLoop`, `useMasterRecorder`, `XenMultitrackRoom` mixdown/rename (`window.prompt`/`window.confirm`), Spectral Paint pointer strokes | Operational logic is closed over React component state or browser prompts. | Lift command controllers into headless service singletons invoked by both React UI and the agent harness. |
