# XenSonar — Empirical Evidence Ledger & Investigation Boundaries (Phase I)

## 1. Inspected Workspace Baseline

| Property | Recorded Value |
| :--- | :--- |
| **Inspection Date** | `2026-12-26T09:22:00-08:00` |
| **Git Commit Hash** | **Unavailable in sandbox** (`git status` returned `fatal: not a git repository (or any of the parent directories): .git` — AI Studio runs on a synced workspace copy without `.git` metadata). |
| **Compiled `index.html` Size** | `11,025,972` bytes (`10,767.6 KB`) |
| **Compiled `index.html` SHA-256** | `a6e3abf0afe23f4dbb3774ad1b50b099efffe405f2b21159a2ae6a8cd1bcca09` |
| **`source-manifest.json` Topology** | `129` sections, `548` source files |
| **TypeScript Core Barrel (`src/ts/index.ts`)** | `52` exported modules compiled into `__XenCore` |
| **IndexedDB Catalog (`XEN_IDB_CATALOG`)** | `23` catalogued databases (`src/ts/runtime/versionedStore.ts:315-353`) |
| **CustomEvent Bus Topics** | `49` distinct `xensonar:*` / `xensonar-*` `CustomEvent` names verified across `src/` |

---

## 2. Epistemic Classification Summary

### 2.1 Verified Existing Functionality (`epistemicStatus: "verified"`)
All 36 capabilities in `capabilities.json` marked `"verified"` (out of 37 catalogued capabilities, plus 3 segregated proposed interfaces) were confirmed directly by reading source files in `src/` and verifying exact file paths, line numbers, exported symbols, parameter bounds, IndexedDB database names, and CustomEvent names:

- **Tier 1 (`directly_callable_global`) — 15 verified capabilities:**
  - `live.mix.pan_and_bass_duck`: `src/mix/01_pan.js:266,319` (`globalThis.__XenBassDuck`)
  - `live.mix.equalizer`: `src/mix/01_pan.js:322` (`globalThis.XenSonarEQ`), `src/quickrack/equalizer/eq-ui.js:425` (`__XenEqFlyout`)
  - `live.mix.dj_mixing_desk`: `src/ui/07b_dj_mix_stage_deck_and_api.js:1883-1884` (`window.__XenDjStage`, `window.__XenMixingDesk`)
  - `tuning.live_grid.inspect_and_set`: `src/post-oct/038-xen-grid-modes.js:681-729` (`globalThis.__XenLiveGrid`)
  - `rfl.hold_engine_and_thunder_patterns`: `src/runtime/instrument/09b_sample_clock_and_hold.js:82-85,671-672` (`globalThis.__XenHoldPatternMemory`, `globalThis.__XenHoldPatternPlan`), `src/ui/09_hold_interval.js:10,56` (`__XenHoldInterval`)
  - `forge.stamp_library.builtin_and_custom`: `src/app/forge/03_spectral_grid_and_archives.js:1635` (`__XenForgeStampLibrary`) + `src/ts/runtime/spectralStampLibrary.ts`
  - `forge.donor.library_and_rich_transfer`: `src/forge/ui/02_donor_routing_and_hearing.js:252` (`globalThis.__XenDonorAccess`), `src/storage/01_donor_library.js:168` (`globalThis.__XenDonorLibrary`), `src/forge/rich_transfer/01_rich_transfer_dsp.js:885` (`globalThis.createRichTransferDSP`)
  - `wave.core.pcm_document_editing`: `src/post-oct/015-xen-wave-editor-w01-modules.js:1326` (`root.__XenWaveCoreW01`), `src/post-oct/015d-xen-wave-ui-structure-and-project-w01.js:1341` (`root.__XenWaveUIW01`)
  - `wave.dsp.fx_repair_and_structure_transfer`: `src/post-oct/015c-xen-wave-dsp-w01.js:3274` (`__XenWaveDSPW01`), `src/post-oct/015c-xen-wave-repair-w01.js:912` (`__XenWaveRepairDSP`), `src/post-oct/015c-xen-wave-structure-w01.js:2111` (`__XenWaveStructureDSP`), `src/quickrack/equalizer/eq-ui.js:162` (`__XenWaveOfflineEQ`)
  - `nodal.backend.model_synthesis_and_installation`: `src/nodal/05_installation_bridge.js:265` (`window.XenSonarNodalBackend`), `src/nodal/01_instrument_model.js:1295` (`__XenNodalBuiltinTroodle`), `src/nodal/12_surface_runtime.js:299` (`__XenNodalHoldPCM`)
  - `multitrack.inbox.ingest_and_tempo_detect`: `src/post-oct/033-xen-multitrack-shared.js:153-155` (`globalThis.__XenMultitrackInbox`)
  - `multitrack.roundtrip.wave_editor_clip_edit`: `src/post-oct/033-xen-multitrack-shared.js:304-306` (`globalThis.__XenMultitrackRoundTrip`)
  - `recording.stems.parallel_capture_to_multitrack`: `src/post-oct/036-xen-stem-recorder.js:282-286` (`globalThis.__XenStemRecorder`), `src/app/forge/01_room_shell.js:2017` (`__XenLiveStemSource`)
  - `persistence.package_station.xenpack_archive`: `src/package_station/00_lazy_boot.js:12` (`globalThis.__XenPackageStation4`), `src/package_station/01_binary_archive.js:1801`
  - `infra.runtime.lazy_loader_room_bus_and_shadow`: `src/startup/00_room_and_function_dispatch.js:203-213` (`window.__XenLazyLoader`), `src/startup/02_runtime_hygiene.js:656,667` (`__XenRoomBus`, `__XenRuntimeHygiene`)

- **Tier 2 (`directly_callable_bundle_scope`) — 14 verified capabilities:**
  - `live.room.session_bridge_capture_restore`: `src/mix/03_meta_menu__before_v2-session-store.js:30-85` (`__XenMainRoomSessionBridge`)
  - `tuning.grid_resolver.pure_math`: `src/ts/runtime/microtonalGridResolver.ts:126-436`
  - `tuning.scala.import_export`: `src/myzel/01c_scala_tuning_and_workbench.js:16,66,90,129`
  - `tuning.user_modes.workbench`: `src/post-oct/038-xen-grid-modes.js:84-145`
  - `material.library.register_and_validate`: `src/audio/materialPackage.js:82`, `src/audio/01b_material_library_and_rfl_bank.js:241,305`, `src/contracts/01_asset_contract.js:9-103`
  - `forge.workspace.state_and_tools`: `src/app/forge/05_forge_state_and_analysis.js:388`, `src/ts/forge/forgeStateReducers.ts`
  - `forge.carrier.projection_and_output_routing`: `src/forge/editor/06_output_routing.js:53,70,112,181,283,377`, `src/forge/analysis/06_polyphonic_transfer.js:25`, `src/ts/forge/carrierOutputRouting.ts`, `src/ts/forge/carrierNoteProjection.ts`
  - `rhythm.tempo_map.live_clock_and_ramps`: `src/rhythm/liveTempoMap.js:11-283`
  - `rhythm.drums.pattern_manager_and_eq`: `src/rhythm/05_canonical_selection.js:9`, `src/rhythm/04c_drum_scheduler_and_transport.js:1`, `src/ts/runtime/drumEqAndBeatLibrary.ts`
  - `rhythm.drums.dub_echo`: `src/rhythm/02_bass_and_rack.js:165-393`
  - `rhythm.bass.daw_transforms_and_grid`: `src/ts/bass/bassDawTools.ts:95-381`, `src/rhythm/02_bass_and_rack.js:27,48`, `src/handoff/00_chat_feature_addons.js:67`
  - `wave.analysis.song_structure_taktometer_and_tonal_map`: `src/rooms/00_song_parts.js:191,296`, `src/rooms/02_lab_meter_and_parts.js:109`, `src/ts/wave/{songStructure,meterMap,tonalMap,partRelations,partReturn}.ts`
  - `psylab.synth.engine_patches_and_fx`: `src/post-oct/034b-xen-room-psylab-ui.js:625`
  - `persistence.sessions.v2_meta_store`: `src/mix/03_meta_menu__after_v2-session-store.js:1,90-93`, `src/sessions/v2-session-store.js:2275-2276`

- **Tier 4 (`ui_bound_only`) — 7 verified capabilities with React/DOM/canvas coupling:**
  - `live.playfield.performance_and_voices` (`src/rhythm/04_workspace_and_transport.js:1204-1292`, `src/runtime/01_instrument_state.js:307`)
  - `rfl.scheduler_and_direct_synthesis` (`src/audio/03b_rfl_pattern_and_sample_playback.js:502`)
  - `material.playback.parallel_runtime_and_lanes` (`src/audio/01c_rfl_preview_and_parallel_runtime.js:370`)
  - `forge.melodic_loop.composer_and_storage` (`src/rooms/canonical.js:229`, `src/post-oct/005-xen-melodic-compact-idb01.js:314`)
  - `wave.spectral_paint.sessions_and_material_graph` (`src/post-oct/015d-xen-wave-spaint-cursor-and-layers-w01.js:1083`, `src/post-oct/015d-xen-wave-material-store-w01.js:535`)
  - `multitrack.timeline.arrangement_and_mixdown` (`src/post-oct/032-xen-room-multitrack.js:75-618`, `src/post-oct/032-xen-room-multitrack-dsp.js:101-116`)
  - `recording.master.take_and_long_archive` (`src/audio/03_recorder.js:2250-2290`)

---

### 2.2 Plausible, Not Yet Fully Verified Functionality (`epistemicStatus: "plausible_unverified"`)

| Area | Source Files | Why Unverified in Phase I |
| :--- | :--- | :--- |
| **XenPolar / Variante Room (`xenpolar.variante.room`)** | `src/post-oct/035-xen-room-xenpolar.js`, `src/ts/xenpolar/xenpolarContracts.ts` | `035-xen-room-xenpolar.js` is a generated esbuild bundle ported from `tools/variante/`; its contract types were verified, but its exported runtime action methods were not invoked or fully unpacked. |
| **Per-Band EQ Mutation Methods on `XenSonarEQ`** | `src/mix/01_pan.js:322`, `src/quickrack/equalizer/` | `XenSonarEQ.bind()` and `XenSonarEQ.capture()` were directly verified; exact programmatic band-gain write methods inside `eq-core` were not audited line-by-line. |
| **Dual Donor A+B Assembly Workbench Internals** | `src/rooms/04_lab_dual_donor_workbench.js`, `src/05_dual_donor.js` | Confirmed present (`xensonar:forge:accept-prepared-donor` at `:534`, IDB `xensonar-dual-donor-material-f35636`), but internal region-blending call signatures were not mapped to individual capabilities. |
| **Desktop / Electron Native Bridges & VST Plugin Host** | `src/package_station/03_desktop_library_sync.js`, `src/post-oct/015c-xen-wave-dsp-w01.js:3295` (`__XenDesktop?.wavePlugin`) | Conditionally active only under Electron/desktop runtime; browser-only sandbox cannot execute desktop IPC paths. |
| **Legacy Short-Symbol Helpers in `js-010-main-bundle`** | Remaining minified-origin files (e.g., `src/app/forge/04_profiles_and_body_models.js`, `src/audio/01_voice_and_rfl_ownership.js`, `src/rhythm/03_live_drum_bodies.js`) | High-level owners and TypeScript runtime modules were mapped, while individual internal 2–3 letter helper functions still undergoing parallel TS refactoring on other branches were deliberately not hardcoded as stable entry points. |

---

### 2.3 Proposed Future Interfaces (`epistemicStatus: "proposed_interface"`)
Three future harness surfaces are recorded strictly inside `capabilities.json -> proposedFutureHarnessInterfaces` (with `"implemented": false`) and Section 3 of `CAPABILITY_MAP.md`:
1. `proposed.harness.facade_v1` — Frozen cold-plane `window.__XenAgentHarness` wrapping Tier-1 & Tier-2 capabilities.
2. `proposed.harness.live_performance_trigger_adapter` — Decoupled Live Room voice trigger & Master Recorder command controller.
3. `proposed.harness.headless_multitrack_renderer` — Prompt-free Multitrack project edit & offline LUFS mixdown/ZIP export service.

---

## 3. Verified IndexedDB Storage Topology (`XEN_IDB_CATALOG`)

Verified in `src/ts/runtime/versionedStore.ts:315-353` (23 databases total):

| Category | Databases (Store Names) |
| :--- | :--- |
| **Active Core (9)** | `xensonar-drum-config-library` (`drumConfigs`), `xensonar-melodic-compact-v1` (`projects`, `instruments`, `working`, `control`), `xensonar-melodic-metadata-m6` (`entries`, `control`), `xensonar-melodic-samples` (`samples`, v3), `xensonar-meta-archive-m9` (`control`, `recordsA`, `recordsB`, `catalogA`, `catalogB`), `xensonar-multitrack-v1` (`projects`), `xensonar-thunder-hold-pattern-plans-v1` (`plans`), `xensonar-thunder-hold-patterns-v1` (`patterns`), `xensonar-xmem-root-follow-bank-v1` (`head`, `configs`) |
| **Forge & Material (9)** | `xensonar-canonical-forge-projects` (`canonicalForgeProjects`), `xensonar-dual-donor-material-f35636` (`sessions`), `xensonar-material-graph-v1` (`clips`, `links`, `recipes`), `xensonar-material-library` (`materials`), `xensonar-spectral-forge-custom-stamps` (`customStamps`), `xensonar-spectral-forge-experiment-state` (`records`), `xensonar-spectral-forge-material-intake-v1` (`records`), `xensonar-spectral-forge-projects` (`forgeProjects`), `xensonar.fractalia.material-experiments` (`states`) |
| **Spool / Long PCM (3)** | `xensonar-master-long-sessions-v1` (`pcm`, `takes`), `xensonar-mru01-flac-temp-v1` (`chunks`), `xensonar-package-station-v4-transport` (`chunks`, `files`) |
| **Historical Melodic Layers (2)** | `xensonar-xmem-melodic-repository-pilot-v1` (`records`, `control`), `xensonar-xmem-melodic-stage-v1` (`projects`, `control`) |

---

## 4. Investigation Boundaries & Methodological Limits

1. **Static-First Empirical Verification:** All file paths, line numbers, symbols, and contracts were verified directly against `src/` files on disk, supplemented by automated JSON validation and source-reference spot-checking.
2. **No Runtime Mutation / No Build Changes:** Per the strict conflict-avoidance mandate, zero files outside `docs/agent-harness/` were modified, no runtime probes were injected into `src/`, and `index.html` was not rebuilt.
3. **Audio-Thread & Worklet Internals:** AudioWorklet processors (`xensonar-nodal-instrument-v1`, `xen-psylab-v1`, `xen-mt-capture`, Entrophon, resident granular RFL) were verified at their JS host/control boundaries rather than via live DSP waveform benchmarking.
4. **Git Push / Sync Boundary:** Because this AI Studio workspace has no `.git` repository directory, direct `git pull` / `git push` commands cannot execute from the shell. Synchronization to GitHub `main` must be performed through AI Studio's GitHub sync workflow after confirming only `docs/agent-harness/*` artifacts are staged.

---

## 5. Automated Spot-Check & Validation Record

Every entry point recorded in `docs/agent-harness/capabilities.json` was validated programmatically via Node.js:
- JSON syntax & schema completeness across all capabilities and proposed interfaces.
- File existence check for 100% of referenced `entryPoints[].file` paths.
- Line-bounds and symbol-substring presence verification within ±2 lines of every cited `entryPoints[].line`.
- Confirmation that no runtime files were touched during this phase.

---

## 6. Phase II Addendum — Architectural Binding Audit & Degrees-of-Freedom Evidence

Phase II extended `docs/agent-harness/` (strictly preserving zero edits outside `docs/agent-harness/` and identical `index.html` SHA-256 `a6e3abf0afe23f4dbb3774ad1b50b099efffe405f2b21159a2ae6a8cd1bcca09`) with three empirically grounded artifacts:

1. **`docs/agent-harness/BINDING_AUDIT.md`** — 9-axis audit and 6-type classification (`essential`, `productive`, `contingent`, `obsolete`, `harmful`, `ununderstood`) across **18** architectural bindings, including a dedicated TypeScript refactoring process self-audit (`src/ts/**`, `tools/ts_module.cjs`, `tools/arch_guardrails.cjs`, `tools/arch_check.cjs`, and VM-slicing tests).
2. **`docs/agent-harness/bindings.json`** — Machine-readable inventory of all 18 audited bindings, 5 freedom axes, 3 exploratory topologies (`implemented: false`), and 5 reversible experiments (`implemented: false`).
3. **`docs/agent-harness/FREEDOM_AND_EXPERIMENTS.md`** — Degrees-of-Freedom Map, Blind Architecture Discovery comparing 3 non-dogmatic topologies, 5 reversible experiments with empirical parity gates and rollback triggers, and the 6-gate Adaptive Integration Policy.

### Phase II Quantitative Empirical Measurements
- **Modal Dialog Coupling:** `36` synchronous `window.prompt` / `window.confirm` calls verified across non-vendor `src/`.
- **TypeScript Topology Split:** `64` `.ts` files on disk under `src/ts/`, `56` registered directly in `source-manifest.json` (`52` in `js-010-main-bundle`, `4` across room chunks), and `8` ES-import-only / barrel files (`index.ts`, `stableIdentity.ts`, `carrierReading.ts`, `carrierWindowPlans.ts`, `meterMap.ts`, `partRelations.ts`, `partReturn.ts`, `tonalMap.ts`).
- **Test-to-Source Textual Coupling:** Out of `575` JS/CJS files in `tests/`, `236` execute raw source in Node `vm.runIn*`/`vm.Script`, `90` slice source via textual markers (`sliceBetween` / `indexOf('function ...')`), and `41` assert directly on `source-manifest.json`.
- **Automated Phase II Validation:** Programmatically verified JSON syntax, 100% `freedCapabilities` ID cross-references against `capabilities.json`, 100% file/line/symbol existence within ±2 lines across all binding evidence entries, unchanged `index.html` SHA-256, and `node tools/build.cjs --check` exit code `0`.

---

## 7. Phase III Addendum — Native C++20 Core (`libxg`), Web-to-Native Bridge, Dual Desktop Hosts & CLAP Layer

Phase III audited the previously unmapped `native/` codebase (`96` files, `46,635` lines, `1,890.6 KB`) and all `32` `src/` files consuming `window.__XenDesktop` / `__xenDesktopToken`, strictly inside `docs/agent-harness/` with zero repository runtime mutations:

1. **`docs/agent-harness/NATIVE_BRIDGE_AUDIT.md`** — Standalone empirical Erkenntnispapier documenting the 5-layer hybrid architecture (`libxg`, JUCE `LocalServer`, Electron `--engine-only` sidecar, WebView shims, and `XenSonar.clap`), live C++20 + Node experimental results, 5 structural drifts/asymmetries, and 5 reversible experiments (`exp.n01`–`exp.n05`).
2. **`docs/agent-harness/native_audit.json`** — Machine-readable inventory of subtree footprints, the 16-route `/__xen_*` contract diff (`11` declared in `coreContracts.ts` vs. `16` served in `LocalServer.cpp`), 13-worklet JS/C++ parity map, 5-offline-kernel C-ABI coverage, 18 live test runs, 6 verified bindings, and 5 proposed experiments.

### Phase III Live Experimental Record (Ephemeral `/tmp` Build, Deleted After Run)
- **C++20 `libxg_nojsc` + `XenSonar.clap`:** All `18` translation units compiled cleanly (`-std=c++20 -O2 -fPIC -DXG_HAVE_JSC=0`, 0 warnings/errors), `XenSonar.clap` linked (`1,390,248` bytes), and **10/10** official C++20 suites passed (`168,129` P14–P16 protocol checks + live `dlopen` of `com.xensonar.psylab` and `com.xensonar.myzelg`).
- **Node.js Native/Bridge Suite:** **6/8** passed (`cpp_core_abi_and_clap`, `desktop_bridge_p10`, `native_transport_order`, `worklet_probe_p11a`, `arch_pilots_a01_a06` [17/17], `arch_guardrails` [5/5]); **2/8** failed solely on stripped `+x` mode bits in container snapshots (`desktop_live_latency.test.cjs:479` [36/37], `desktop_linux_parity.test.cjs:446` [22/23]).

---

## 8. Phase IV Addendum — Spectral Forge Multi-Engine Resynthesis & Dual-Donor Ecology

Phase IV audited the entire Spectral Forge subsystem (`139` files, `49,949` lines, `2,107.5 KB` across `src/forge/`, `src/app/forge/`, `src/ts/forge/`, `src/05_dual_donor.js`, `src/rooms/04_lab_dual_donor_workbench.js`, and `src/rooms/00_dual_aligned_dsp.js`), strictly inside `docs/agent-harness/` with zero runtime mutations:

1. **`docs/agent-harness/FORGE_ECOLOGY_AUDIT.md`** — Standalone empirical Erkenntnispapier mapping all **8** coexisting resynthesis engine lineages (`revised/` & `original/` Gestalt/Material, Hybrid/Cecilia, Pure Dieter, Dual Donor, Emilia, Fractalia, Rich Transfer), the **7**-section eager-vs-lazy split (`890.0 KB` / `43.0%` eager vs. `1,180.3 KB` / `57.0%` lazy), **6** audited structural bindings, and **5** reversible experiments (`exp.f01`–`exp.f05`).
2. **`docs/agent-harness/forge_audit.json`** — Machine-readable inventory cross-linked to `capabilities.json` with exact `file:line:symbol` evidence across all bindings and worker spawners.

### Phase IV Live Experimental Record
- **18/18** core Forge/Donor/Worker/TS-Parity Node suites PASSED (`100%`), including `dual_donor_aligned.test.cjs` (`10/10`, `26.2 s`), `forge_emilia_carrier_worker.test.cjs` (`3/3`, `37.6 s`), and `forge_pink_transfer.test.cjs` (`8/8`, `505 ms` — currently missing from `GREEN_NODE_TESTS.txt`).
- **Key Structural Discoveries:** Inverted Dual Donor dependency (`__F35636DualDSP` in `forge-engines` requires registration from `js-019-xen-room-lab`), 23-file hand-split CommonJS `module_bundle/` with `.toString()` micro-loader, retained `original/` DSP serialized alongside `revised/` in `__F352WorkerScript()`, 5 separate Blob Worker spawners, and the already-existing lazy global `__SpectralForgeF35` super-facade.

---

## 9. Phase V Addendum — Narrative Architecture Transfer (*Operation: Improvement* → XenSonar)

Phase V analyzed the attached 63-page German manuscript *Operation: Improvement* (`public/assets/aistudio/Operation_Improvement_edit_2025__HS_GP___slk_39261adb.pdf`, Episodes 1–47) for transferable systems philosophies, architectural heuristics, and explicit analogy boundaries relative to XenSonar, strictly inside `docs/agent-harness/` with zero runtime mutations:

1. **`docs/agent-harness/NARRATIVE_ARCHITECTURE_TRANSFER.md`** — Standalone Erkenntnispapier extracting **10** textually cited structural patterns (`pattern.oi.01_second_layer_decoder` .. `pattern.oi.10_diegetic_spiral_and_eiter_to_honig`), mapping 9 novel archetypes to XenSonar engineering roles, proposing **3** bounded design heuristics (`exp.oi01`–`exp.oi03`, `[PROPOSED — NOT IMPLEMENTED]`), and applying Episode 34's own anti-circularity fact-check rule (*Footnote 1*) to define explicit analogy limits and non-transferable anti-patterns.
2. **`docs/agent-harness/narrative_transfer.json`** — Machine-readable companion linking all 10 narrative patterns (`sourceEpisodes`, `pdfPages`, verbatim `sourceQuote`, `analogyLimit`) exclusively to verified binding and experiment IDs across `bindings.json`, `native_audit.json`, and `forge_audit.json`.
3. **`docs/agent-harness/narrative-ts/`** — Standalone, strictly typed (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `erasableSyntaxOnly`) executable TypeScript refactoring of the novel's narrative cosmos (`tsconfig.json`, `units.ts`, `zones.ts`, `identities.ts`, `protocols.ts`, `bookGraph.ts`, `index.ts`, `narrative_world.test.ts`), verified via `tsc --noEmit` and `node --test`.

### Phase V Epistemic & Cross-Reference Validation
- **Source Grounding:** 10/10 patterns cite exact Episode numbers, PDF pages (`1..63`), and verbatim excerpts from the attached manuscript.
- **Codebase Cross-Linking:** 100% of `linkedBindings` and `linkedExperiments` resolve against verified IDs in Phases II–IV (`bindings.json`, `native_audit.json`, `forge_audit.json`) plus Phase V's `proposedDesignExperiments` (all flagged `implemented: false`).
- **Strict Conflict-Free Isolation:** Zero edits outside `docs/agent-harness/`; `index.html` SHA-256 unchanged and `node tools/build.cjs --check` exit code `0`.

---

## 10. Phase VI Addendum — Desktop Edition, Ubuntu App Center Snap & Hidden Bugs Deep Audit

Phase VI audited the XenSonar Desktop stack (Electron `45.8.2` shell, `preload.js`, `library_vault.js`, `updater_core.js`, `launcher.sh`, `desktop_bridge.js`, C++20 JUCE Studio Engine `Main.cpp`/`AudioEngine.cpp`/`LocalServer.cpp`/`LinuxIntegration.cpp`/`WebStreamProcessor.cpp`, `CMakeLists.txt`, Linux `.deb` `postinst`/`install.sh`, Windows `xensonar.iss`, `server.js`), the Ubuntu App Center Snap stack (`snap/snapcraft.yaml`, `native/desktop/packaging/snap/*`, `tools/snap/*`, `.github/workflows/ubuntu-snap*.yml`, `.github/workflows/desktop.yml`), and their web-side consumers (`src/package_station/03_desktop_library_sync.js`, `src/forge/editor/07b_preview_controls_and_panels.js`), strictly inside `docs/agent-harness/` with zero runtime mutations:

1. **`docs/agent-harness/DESKTOP_SNAP_DEEP_AUDIT.md`** — Standalone empirical Erkenntnispapier documenting **12** verified hidden bugs (`bug.ds.*`, led by 1 critical empirically reproduced folder-switch data-loss bug and 4 high-severity MIDI/IPC/security bugs) and **8** structural build-and-packaging elegance proposals (`opt.ds.*`, `[PROPOSED — NOT IMPLEMENTED]`) for Desktop and Snap.
2. **`docs/agent-harness/desktop_snap_audit.json`** — Machine-readable inventory of all 12 verified bugs, 8 build/packaging optimizations (`implemented: false`), exact `file:line:symbol` evidence pointers, and live check outputs.

### Phase VI Live Verification & Reproduction Record (2026-12-29)
- **Empirical Reproduction (`bug.ds.library_manifest_stale_cache`):** Isolated `os.tmpdir()` Node probe against real `native/desktop/electron/library_vault.js` confirmed that switching `dirA -> dirB` skips 100% of existing items (`rootMissing: true`, `step2_skippedExistingItems: ['db:s:1', 'db:s:2']`), writing one new item overwrites `manifest.libraryDir` to `dirB`, and next-boot `detectExternalChanges` returns `rootMissing: false`, `externallyDeleted: ['db:s:1', 'db:s:2']` — triggering automatic deletion in `03_desktop_library_sync.js:315`.
- **Live Test Suites:** `108/112` tests passed across 16 Desktop/Snap suites (`64/67` core + `44/45` extended); **1** active repo regression confirmed on `main` (`tests/desktop_updater_playhead_audio_hardening.test.cjs:63` vs `07b_preview_controls_and_panels.js:1870-1882`); **3** failures isolated as sandbox-only environment artifacts (`jq` absent for `snap_source_provenance.test.cjs:23`; `+x` stripped on `postinst` and `install.sh`).
- **Strict Conflict-Free Isolation:** Zero edits outside `docs/agent-harness/`; `index.html` SHA-256 unchanged (`a6e3abf0afe23f4dbb3774ad1b50b099efffe405f2b21159a2ae6a8cd1bcca09`) and `node tools/build.cjs --check` exit code `0`.

### Phase VI-B Implementation Record on `main` (2026-12-29)
- **Bundle Rebuild:** `node tools/build.cjs && node tools/build.cjs --check` passed (`11026185 bytes`, SHA-256 `51783b103889879806c9819018e761c21345f96061187b1624e1e1f8256297af`).
- **Implemented Refinements:** Folder-switch manifest reset (`library_vault.js`, `main.js`, `03_desktop_library_sync.js`), Electron renderer permission allowlist (`main.js`), dual-lane realtime/control RPC queues (`preload.js`), USB MIDI hot-plug polling + `MIDIAccess.onstatechange` (`Main.cpp`, `desktop_bridge.js`), PCM queue buffer recycling + 8-byte alignment check (`desktop_bridge.js`, `Main.cpp`), `XenSonarGstSink` CMake split (`CMakeLists.txt`, `WebAudioOutput.cpp`), `launcher.sh` Snap `ldd` skip + signal guard + complete shell rollback, `postinst` symlink/group/`flock` hardening, `verify-desktop-source.sh` Node fallback, `snapcraft.yaml` empty-dir/dangling-symlink cleanup, `server.js` static-asset 404 guard, and Forge Electron latency hint fix (`07b_preview_controls_and_panels.js`).
- **Regression Suite:** Added `tests/desktop_phase6_hardening.test.cjs` + folder-switch regression test in `tests/desktop_library_vault.test.cjs`; all 17 Desktop & Snap suites verified passing (`92/92`).


