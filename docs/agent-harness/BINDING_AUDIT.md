# XenSonar — Architectural Binding Audit & TypeScript Process Self-Audit (Phase II)

> **Guiding Principle:** *Maximum functional coherence, minimum premature commitment.*  
> **Companion Data:** [`bindings.json`](./bindings.json) (machine-readable inventory, cross-linked to [`capabilities.json`](./capabilities.json))  
> **Next Document:** [`FREEDOM_AND_EXPERIMENTS.md`](./FREEDOM_AND_EXPERIMENTS.md) (Degrees-of-Freedom Map, Blind Architecture Discovery, Reversible Experiments & Adaptive Integration Protocol)

---

## 1. Method & Epistemic Discipline

Following Phase I's empirical capability map (`CAPABILITY_MAP.md`), Phase II applies a structured **Solutio (Unbinding) Audit** to XenSonar's current architecture. Rather than assuming that historical room boundaries, legacy concatenation patterns, or even the ongoing TypeScript refactoring layout are permanently optimal, every major structural coupling is audited along **nine empirical axes**:

1. **Origin** — How and why the binding historically emerged.
2. **Necessity** — What part of the binding is forced by musical correctness, Web Audio physics, or product invariants.
3. **Contingency** — What part is merely historical convention.
4. **Cost** — What the binding blocks (agent addressability, testing, composability, cognitive clarity).
5. **Coherence Benefit** — What real value the binding currently delivers (never discarded blindly).
6. **Reversibility** — How cheaply and safely it can be loosened (`high` / `medium` / `low`).
7. **Freed Capabilities** — Exact capability IDs from `capabilities.json` unlocked if unbound.
8. **Risk** — What could regress if unbound naively.
9. **Parity Verification** — How behavioral/musical equivalence is proven before and after any unbinding.

Every audited binding is classified into one of six non-dogmatic categories:

| Classification | Meaning | Count |
| :--- | :--- | :---: |
| **`essential`** | Forced by acoustics, Web Audio / RT physics, offline `file://` delivery, or physical unit safety. Keep & protect. | **3** |
| **`productive`** | Historically grown coupling that currently delivers genuine runtime/encapsulation value, though not inherently eternal. Adapt carefully. | **1** |
| **`contingent`** | Historically reasonable decision that now restricts alternative topologies, composability, or machine addressability. Prime candidate for reversible unbinding. | **8** |
| **`obsolete`** | Retained only for retired legacy migration paths. Quarantine and eventually sunset. | **1** |
| **`harmful`** | Actively impedes headless execution, testability, or structural evolution without unique musical value. Highest-priority unbinding targets. | **4** |
| **`ununderstood`** | Opaque boundary whose internals are not yet fully verified. Audit empirically before deciding. | **1** |

**Strict Epistemic Separation:** All 18 bindings below are verified directly against files on disk (except `bind.room.opaque_generated_variante`, explicitly marked `ununderstood_binding`). Zero runtime, build, style, or test files were modified during this audit (`index.html` SHA-256 unchanged: `a6e3abf0afe23f4dbb3774ad1b50b099efffe405f2b21159a2ae6a8cd1bcca09`).

---

## 2. Empirical Workspace Snapshot

| Metric | Verified Count | Source |
| :--- | :---: | :--- |
| Manifest sections / source files | `129` / `548` | `source-manifest.json` |
| TypeScript files on disk (`src/ts/**/*.ts`) | `64` | `src/ts/**` |
| TS files directly listed in `source-manifest.json` | `56` (`52` main + `4` room chunks) | `source-manifest.json` |
| TS files ES-imported only / barrel (`index.ts`, `meterMap.ts`, etc.) | `8` | `src/ts/**` |
| IndexedDB databases (`XEN_IDB_CATALOG`) | `23` (`9` Core, `9` Forge/Material, `3` Spool, `2` Legacy Melodic) | `src/ts/runtime/versionedStore.ts:341` |
| Synchronous `window.prompt` / `window.confirm` calls in `src/` | `36` | Static scan across non-vendor `src/` |
| Test/helper JS/CJS files in `tests/` | `575` | Static scan across `tests/` |
| Tests running raw source in `vm.runIn*` / `new vm.Script` | `236` | Static scan across `tests/` |
| Tests slicing raw JS via textual markers (`sliceBetween` / `indexOf('function ...')`) | `90` | Static scan across `tests/` |
| Tests asserting directly on `source-manifest.json` | `41` | Static scan across `tests/` |

---

## 3. Master Architectural Binding Matrix (18 Audited Bindings)

### 3.1 UI & Component Closure Bindings

| ID | Classification | Reversibility | Core Finding | Freed Capabilities |
| :--- | :---: | :---: | :--- | :--- |
| `bind.ui.browser_modal_dialogs` | **`harmful`** | `high` | **36** direct `window.prompt`/`window.confirm` calls sit inside domain mutation handlers (`032-xen-room-multitrack.js:75,76,152,257,259,414`, `03_recorder.js:2030,2184`, `XenMetaEditor.js:1585+`, `038-xen-grid-modes.js:515,527`). Blocks headless and automated execution completely. | `multitrack.timeline.arrangement_and_mixdown`, `persistence.sessions.v2_meta_store`, `rfl.hold_engine_and_thunder_patterns`, `recording.master.take_and_long_archive`, `tuning.user_modes.workbench` |
| `bind.ui.react_hook_engine_ownership` | **`harmful`** | `medium` | Core engines (`useRootFollowLoop` in `03b_rfl_pattern_and_sample_playback.js:502`, Master Recorder `Dve` in `03_recorder.js:969`, Live Playfield `Zke` in `04_workspace_and_transport.js:1207`) live inside React hooks — even though `03_recorder.js:967` proves a clean headless factory (`__xenCreateLongPcmStreamPlayer`) works right beside `Dve`. | `live.playfield.performance_and_voices`, `rfl.scheduler_and_direct_synthesis`, `recording.master.take_and_long_archive` |
| `bind.ui.pointer_bound_spectral_paint` | **`contingent`** | `medium` | Spectral Paint (`js-015d2-xen-chunk-wave-spaint`) stores recipes headlessly in `__XenMaterialStore` (`015d-xen-wave-material-store-w01.js:535`), yet field editing mutations remain coupled to canvas overlay session methods. | `wave.spectral_paint.sessions_and_material_graph` |
| `bind.ui.room_mount_melodic_export` | **`contingent`** | `medium` | Pure melodic math/archive TS modules live in `js-010-main-bundle`, yet full composition & export remain bound to mounting lazy room `js-018-xen-room-canonical` (`src/rooms/canonical.js:2,229`). | `forge.melodic_loop.composer_and_storage` |

### 3.2 Room-vs-Capability Ownership Bindings

| ID | Classification | Reversibility | Core Finding | Freed Capabilities |
| :--- | :---: | :---: | :--- | :--- |
| `bind.room.analysis_trapped_in_lab` | **`harmful`** | `high` | Domain-general PCM analysis (**Taktometer**, `songStructure.ts`, `meterMap.ts`, `tonalMap.ts`, `partRelations.ts`, `partReturn.ts`, `__xenSongPartsExport`) lives in `src/ts/wave/` yet is compiled exclusively inside lazy room `js-019-xen-room-lab` (`src/rooms/00_song_parts.js:298`, `02_lab_meter_and_parts.js:109`). | `wave.analysis.song_structure_taktometer_and_tonal_map`, `wave.core.pcm_document_editing`, `multitrack.inbox.ingest_and_tempo_detect` |
| `bind.room.psylab_fx_host_coupling` | **`contingent`** | `high` | Psy Lab's synth/FX engine (`034-xen-room-psylab.js:14` `PARAMS`) already consumes Main Room tuning and bounces to `__XenMultitrackInbox`, yet its engine lifecycle is packaged inside lazy room `js-020c-xen-room-psylab`. | `psylab.synth.engine_patches_and_fx`, `multitrack.inbox.ingest_and_tempo_detect` |
| `bind.room.opaque_generated_variante` | **`ununderstood`** | `medium` | `src/post-oct/035-xen-room-xenpolar.js` (`var __xenVariante`) is generated from `tools/variante/` and excluded from `arch_check.cjs` readability checks (`:527`). Must be audited at source before unbinding or locking. | `xenpolar.variante.room` |

### 3.3 Delivery, Scope, Singleton & Storage Bindings

| ID | Classification | Reversibility | Core Finding | Freed Capabilities |
| :--- | :---: | :---: | :--- | :--- |
| `bind.delivery.single_file_offline_blob_workers` | **`essential`** | `low` | Single-file `index.html` running offline under `file://` requires inline Blob Workers, `data:` AudioWorklets, and `.toString()` worker preludes (`__xenAddWorkletModule`, `__XenFFT.workerSource`, `createWaveStructure.toString()`, `WORKLET`). Protect as a core product invariant. | `wave.dsp.fx_repair_and_structure_transfer`, `wave.analysis.song_structure_taktometer_and_tonal_map`, `nodal.backend.model_synthesis_and_installation`, `infra.runtime.lazy_loader_room_bus_and_shadow` |
| `bind.bundle.lexical_concatenation_scope` | **`productive`** | `high` | `js-010-main-bundle` lexical concatenation keeps `window` clean and avoids module overhead, but hides **14 already-headless Tier-2 controllers** (`__XenMainRoomSessionBridge`, `__XenLiveTempo`, `__XenBassGrid`, `__mlSharedDrumMachine`, `__xenScalaImport`, `__registerDurableMaterial`, `__XenMetaSessions`) behind bundle scope. | 7 core Tier-2 capability clusters (see `bindings.json`) |
| `bind.runtime.global_singletons` | **`contingent`** | `medium` | Single-instance global controllers (`__XenLiveTempo`, `__XenRoomBus`, `__XenMultitrackInbox`, `__XenMaterialStore`) prevent parallel headless evaluation and speculative non-destructive agent drafts. | `tuning.live_grid.inspect_and_set`, `rhythm.tempo_map.live_clock_and_ramps`, `multitrack.inbox.ingest_and_tempo_detect`, `infra.runtime.lazy_loader_room_bus_and_shadow` |
| `bind.storage.fragmented_23_idb_catalog` | **`contingent`** | `low` | 23 separate IndexedDB databases (`versionedStore.ts:341`) + mixed `localStorage` keys (`xensonar.psylab.instruments.v1`, `v2-session-store`) isolate faults well, but prevent atomic cross-room workspace snapshots outside Package Station v4. | `persistence.sessions.v2_meta_store`, `persistence.package_station.xenpack_archive`, `material.library.register_and_validate` |
| `bind.storage.legacy_melodic_idb_layers` | **`obsolete`** | `high` | Historical pilot/stage databases (`xensonar-xmem-melodic-repository-pilot-v1`, `xensonar-xmem-melodic-stage-v1` at `versionedStore.ts:337-338`) remain in the active catalog despite being superseded by `xensonar-melodic-compact-v1`. | `forge.melodic_loop.composer_and_storage`, `persistence.package_station.xenpack_archive` |
| `bind.audio.browser_gesture_and_param_physics` | **`essential`** | `low` | Web Audio gesture unlock, RT audio-thread zero-allocation discipline (`R2`), and non-zero `exponentialRampToValueAtTime` (`auditRuntimeSafety`) are non-negotiable platform physics. | `live.playfield.performance_and_voices`, `rfl.scheduler_and_direct_synthesis`, `nodal.backend.model_synthesis_and_installation`, `psylab.synth.engine_patches_and_fx` |

---

## 4. Dedicated Self-Audit: Is the TypeScript Refactoring Creating New Premature Bindings?

A central warning of structural unbinding (*¬ VI Die Liebenden*) is that **modernization tooling itself can quietly replace old rigidities with new orthodoxies**. Auditing XenSonar's active TypeScript refactoring pipeline (`src/ts/**`, `tools/ts_module.cjs`, `tools/arch_guardrails.cjs`, `tools/arch_check.cjs`, and `tests/`) yields five concrete, empirically grounded findings:

### 4.1 What Is Genuinely Essential (Keep & Strengthen)
- **`bind.ts.branded_units_and_core_contracts` (`essential`):** `src/ts/core/units.ts` (15 physical branded units such as `FrequencyHz`, `Cents`, `PitchRatio`, `AudioSeconds`, `SampleIndex`, `TempoBpm`) and `src/ts/runtime/coreContracts.ts` (5 runtime contracts: Pitch, Time, Material, Voice, NativeRPC) encode **architecture-independent musical truth** with zero runtime footprint. These contracts increase coherence *without* prematurely committing to any UI room structure.

### 4.2 Four Subtle Premature Bindings Inside the TS Refactoring Process

1. **Dual Graph Ownership (`bind.ts.manifest_dual_registration_and_r1` — `contingent`):**
   - `tools/ts_module.cjs:60-108` bundles 52 main-bundle `.ts` files into one `__XenCore` IIFE and synthesizes 52 backwards-compatible `var __XenTs_<basename>=__XenCore.<basename>` aliases.
   - Simultaneously, `tools/arch_guardrails.cjs:97-108` (`R1-ts-runtime-ownership`) requires **every `.ts` file inside `src/ts/runtime/`** to be explicitly registered in `source-manifest.json`.
   - **Premature-binding effect:** Developers cannot decompose a `src/ts/runtime/` module into private ES-imported sub-modules without also registering them in the legacy concatenation manifest (contrast `src/ts/wave/`, where `meterMap.ts`, `tonalMap.ts`, `partRelations.ts`, and `partReturn.ts` are cleanly imported by `songStructure.ts` without manifest registration!).

2. **Fossilizing Room Boundaries Inside `src/ts/` (`bind.ts.room_mirrored_directory_layout` — `contingent`):**
   - Directory placement under `src/ts/{forge,live,melodic,nodal,wave,bass,psylab,xenpolar,multitrack}` mirrors current UI rooms rather than room-agnostic capability planes.
   - Meanwhile, **52 of 56** manifest TS files sit eagerly inside `js-010-main-bundle` (including `nodal`, `forge`, `melodic`, `bass`, and `multitrack` modules whose UI rooms are lazy), `src/ts/runtime/` has grown into a 31-file mixed bag (drum EQ, spectral stamps, melodic archive, RFL crisis policy, world storage), and `src/ts/wave/songStructure.ts` already contradicts its own directory by loading inside `js-019-xen-room-lab`.
   - **Risk:** If TS refactoring simply translates each room's JS file 1:1 into `src/ts/<room>/`, it reproduces the old room-centric architecture in stricter syntax instead of discovering cleaner capability boundaries.

3. **Textual-Marker Test Ossification (`bind.tests.vm_textual_source_slicing` — `harmful`):**
   - Out of **575** JS/CJS files under `tests/`, **236** run raw source inside `vm.runIn*`, **90** slice raw source files via exact string markers (`indexOf('function p2e(')`, `indexOf('function due(e)')`, `indexOf('const __XenBassGrid=')`, `sliceBetween(...)`), and **41** assert directly on `source-manifest.json`.
   - **Premature-binding effect:** Even after logic moves into clean TypeScript, legacy JS wrapper shells and 2–3 letter minified function names must be artificially preserved so string-slicing tests do not break. The test suite unintentionally acts as an anchor holding back readability and unbinding!

4. **Frozen First-Wave Decomposition Filenames (`bind.tooling.arch_check_hardcoded_file_lists` — `contingent`):**
   - `tools/arch_check.cjs` enforces excellent universal invariants (`auditRuntimeSafety`, global `195 KB` ceiling, `index.html` budget).
   - However, Auditor 3 (`splitCoreFiles`, lines `273-300`, 26 exact paths) and Auditor 5 (`expectedDocRefs`, lines `391-415`, 23 exact filename tokens) hardcode the exact file paths of the *first* modularization pass. Any future consolidation or capability-plane reorganization will fail CI unless those hardcoded lists are converted to invariant-based directory/section budgets.

---

## 5. Priority Unbinding Sequence (Impact vs. Risk)

| Priority | Binding ID | Why Now? | Safe Next Step |
| :---: | :--- | :--- | :--- |
| **1** | `bind.ui.browser_modal_dialogs` | Highest agent-blocking cost, highest reversibility, zero musical risk. | Extract prompt-free command functions behind existing UI `confirm`/`prompt` wrappers (`exp.02`). |
| **2** | `bind.bundle.lexical_concatenation_scope` | 14 headless Tier-2 controllers already exist and need zero DSP rewrite. | Expose opt-in read-only probe first (`exp.01`), then frozen typed facade. |
| **3** | `bind.room.analysis_trapped_in_lab` | `songStructure.ts` + Taktometer is already cleanly modularized in TS and needed across 3+ rooms. | Move into a room-agnostic lazy analysis chunk (`exp.03`). |
| **4** | `bind.tests.vm_textual_source_slicing` + `bind.tooling.arch_check_hardcoded_file_lists` | Unblocks every subsequent refactor from brittle string/filename breakage. | Dual-track contract test migration pilot (`exp.04`) + invariant-based `arch_check` budgets. |
| **5** | `bind.ui.react_hook_engine_ownership` | Unlocks Tier-4 Live Room, RFL, and Master Recorder for headless execution. | Extract `createMasterRecorderController` behind `useSyncExternalStore` (`exp.05`). |
| **Hold** | `bind.room.opaque_generated_variante`, `bind.storage.fragmented_23_idb_catalog` | Requires dedicated source audit (`tools/variante/`) or careful lossless migration before any change. | Audit first; do not rush premature consolidation. |
