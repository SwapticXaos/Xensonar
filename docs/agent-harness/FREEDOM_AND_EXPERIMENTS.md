# XenSonar — Degrees of Freedom, Blind Architecture Discovery & Reversible Experiments (Phase II)

> **Epistemic Status:**  
> - **Section 1 (Freedom Map)** is derived directly from verified bindings in [`bindings.json`](./bindings.json) and [`capabilities.json`](./capabilities.json).  
> - **Sections 2–4 (Alternative Topologies, Reversible Experiments & Adaptive Integration Policy)** are **`[PROPOSED / EXPLORATORY — NOT IMPLEMENTED]`**. None of the topologies or experiments below exist on `main` yet; they define an empirical path from *Solutio* (structural unbinding) to *Coagulatio* (regulated synthesis).

---

## 1. Freedom Mapping: Five Degrees of Freedom XenSonar Currently Lacks

Rather than starting with a preconceived target framework, we ask: **what concrete operational freedoms are currently denied by XenSonar's existing bindings?**

| Freedom Axis | Currently Blocked Capability | Blocking Bindings (`bindings.json`) | Desired Degree of Freedom |
| :--- | :--- | :--- | :--- |
| **1. Human UI vs. Machine Addressability** | Core musical actions (record master take, edit multitrack arrangement, paint spectral transform, rename/delete projects, trigger Live Room voices) cannot run without React clicks, pointer strokes, or dismissing 36 `window.prompt`/`window.confirm` dialogs. | `bind.ui.browser_modal_dialogs`, `bind.ui.react_hook_engine_ownership`, `bind.bundle.lexical_concatenation_scope`, `bind.ui.pointer_bound_spectral_paint` | Every musical mutation is a pure headless command first; React UI and an AI/script harness are equal peer clients over the same command contract. |
| **2. Rooms vs. Capabilities** | Capabilities cannot be freely combined across rooms (e.g., running **Taktometer** / Song Structure on a Master Recorder take or Multitrack clip requires loading Lab `js-019-xen-room-lab`; applying Psy Lab FX requires mounting Psy Lab). | `bind.room.analysis_trapped_in_lab`, `bind.room.psylab_fx_host_coupling`, `bind.ui.room_mount_melodic_export`, `bind.ts.room_mirrored_directory_layout` | Rooms serve as ergonomic human workspaces (visual views and workflow presets), never as exclusive owners of DSP, analysis, or data. |
| **3. Historical vs. Emergent Architecture** | Renaming legacy symbols, merging transitional splits, or reorganizing TS files breaks 90 textual-marker VM tests, 41 manifest-asserting tests, 26 hardcoded `arch_check.cjs` filenames, or guardrail `R1`. | `bind.tests.vm_textual_source_slicing`, `bind.tooling.arch_check_hardcoded_file_lists`, `bind.ts.manifest_dual_registration_and_r1`, `bind.storage.legacy_melodic_idb_layers` | Automated gates verify musical, physical, and budget invariants (Pitch, Time, Material, Voice, PCM parity, size ceilings), leaving internal file layout free to evolve. |
| **4. Live Session vs. Speculative Evaluation** | Neither users nor AI agents can run parallel A/B musical drafts, dry-run arrangements, or isolated headless renders without mutating global singletons or live IndexedDB stores. | `bind.runtime.global_singletons`, `bind.storage.fragmented_23_idb_catalog`, `bind.audio.browser_gesture_and_param_physics` | Pure factory-instantiated engines (`createX(deps)`) allow isolated in-memory speculative runs before explicit commit to live studio state. |
| **5. Tight Cohesion vs. Independent Subsystem Evolution** | Upgrading or swapping one subsystem (e.g. Xensonar Variante / XenPolar, Spectral Paint worker, Multitrack renderer) risks silent cross-file side effects or opaque boundaries. | `bind.room.opaque_generated_variante`, `bind.bundle.lexical_concatenation_scope`, `bind.storage.fragmented_23_idb_catalog` | Explicit cold-plane contracts (`coreContracts.ts` + `units.ts`) govern every inter-subsystem handoff while preserving zero-allocation hot audio paths. |

---

## 2. Blind Architecture Discovery `[PROPOSED / EXPLORATORY — NOT IMPLEMENTED]`

To prevent falling into a single premature architectural orthodoxy, we compare **three genuinely distinct organizational topologies** alongside today's Room-Centric baseline. **No winner is declared in advance** — each topology must earn adoption through isolated, reversible experiments.

### Topology A — Capability-Plane Architecture (`topology.capability_planes`)
- **Core Idea:** Organize XenSonar around **5 horizontal musical planes** rather than UI Rooms I–V:
  1. *Tuning & Time Kernel* (`units.ts`, `microtonalGridResolver`, `liveTempoMap`, Scala, User Modes)
  2. *Sound Generation & Synthesis Engines* (Direct RFL, Entrophon, Nodal, PsyEngine, Drums, Bass, Emilia/Fractalia)
  3. *Analysis & Spectral Transformation* (**Taktometer**, Song Structure, Meter/Tonal Map, Donor Analysis, Rich Transfer, Wave DSP, Spectral Paint field ops)
  4. *Material & Arrangement Graph* (`coreContracts.ts` Material revisions, `__XenMaterialStore`, Durable Material Library, Multitrack timeline/mixdown, Package Station)
  5. *Views & Surfaces* (Human UI Rooms I–V + AI Agent Harness as peer clients)
- **What It Frees:** Dissolves `bind.room.analysis_trapped_in_lab`, `bind.room.psylab_fx_host_coupling`, `bind.ts.room_mirrored_directory_layout`, and `bind.ui.react_hook_engine_ownership`.
- **Main Risk / Tradeoff:** Lazy chunk boundaries must be redesigned around heavy DSP payloads rather than room navigation, or initial boot time could grow.

### Topology B — Command-and-Artifact Graph Studio (`topology.command_graph_studio`)
- **Core Idea:** Model every musical mutation (tune grid, extract donor, apply spectral stamp, slice PCM, arrange multitrack clip, render mixdown) as a **serializable, deterministic command** operating on immutable versioned Material artifacts (`coreContracts.ts` Contract 3). Real-time live jamming enters the graph as captured audio/event takes.
- **What It Frees:** Eliminates `bind.ui.browser_modal_dialogs`, `bind.ui.pointer_bound_spectral_paint`, `bind.runtime.global_singletons`, and unifies human studio workflows with AI-agent pipelines and reproducible undo/branching.
- **Main Risk / Tradeoff:** Higher conceptual overhead for immediate improvised live performance unless live performance remains a fast direct path feeding into the artifact graph.

### Topology C — Minimal Shared Kernel + Federated Capability Adapters (`topology.dual_kernel_federated_rooms`)
- **Core Idea:** Keep existing room chunks, single-file `index.html` build, and ongoing parallel TS branch work intact, while introducing a **thin frozen Capability Registry** (`__XenCapabilities`) and prompt-free command adapters at the boundary of each room. Internal engines migrate opportunistically behind stable contracts.
- **What It Frees:** Immediately resolves `bind.bundle.lexical_concatenation_scope` (14 headless Tier-2 controllers) and `bind.ui.browser_modal_dialogs` (36 modal locks) with minimal merge friction across parallel branches.
- **Main Risk / Tradeoff:** Softens deeper room-ownership couplings via adapters rather than immediately dissolving them; risk of adapter sprawl if not periodically pruned.

### Comparative Decision Matrix (Exploratory)

| Criterion | Current Room-Centric | Topology A (Capability Planes) | Topology B (Command Graph) | Topology C (Federated Adapters) |
| :--- | :---: | :---: | :---: | :---: |
| **Offline `file://` Single-File Fit** | Proven | High (with DSP-based lazy chunks) | High | Very High (unchanged build) |
| **Parallel-Branch Conflict Risk** | Baseline | High if done before branch convergence | High if done before branch convergence | Very Low |
| **AI-Agent Workflow Composability** | Low (Tier-4 UI traps) | Very High | Maximum (replayable & speculative) | High (incremental) |
| **Live Improvisation Ergonomics** | Very High | Very High | Medium (needs fast live capture bridge) | Very High |
| **Reversibility of First Step** | — | Medium | Medium | Very High |

**Strategic Observation:** Topology C is the **safest near-term bridge** while parallel branches finish TS porting; Topology A's capability planes and Topology B's immutable command/artifact semantics can be **empirically tested one subsystem at a time** (via the experiments below) without committing the entire codebase prematurely.

---

## 3. Five Reversible Experiments & Empirical Parity Protocol `[PROPOSED / EXPLORATORY — NOT IMPLEMENTED]`

Every experiment follows four strict rules: **(1) Small isolated blast radius**, **(2) Zero silent changes to musical output**, **(3) Explicit automated parity gate**, and **(4) Concrete rollback trigger**.

| Experiment ID | Target Bindings | Scope & Isolation Boundary | Empirical Parity Gate | Rollback Trigger |
| :--- | :--- | :--- | :--- | :--- |
| **`exp.01_read_only_capability_probe`** | `bind.bundle.lexical_concatenation_scope`, `bind.runtime.global_singletons` | Additive read-only frozen snapshot observer over Tier-1/Tier-2 state (LiveGrid, LiveTempo, RoomBus, Material counts, Multitrack summary). Zero writers touched. | 0 console errors; 0 allocations in audio callbacks; `check:arch` 6/6; `arch_guardrails` 5/5; all green Node tests unchanged. | Boot latency increase > 5 ms, mutable reference leak, or symbol conflict with parallel branches. |
| **`exp.02_prompt_free_multitrack_command_port`** | `bind.ui.browser_modal_dialogs` | Split the 6 `window.prompt`/`window.confirm` actions in `032-xen-room-multitrack.js` into pure command functions called by both the React confirmation wrapper and headless callers. | Identical `xensonar-multitrack-v1` IndexedDB project JSON from UI click vs. direct command; Playwright verifies human dialogs still guard interactive clicks. | Any regression in Multitrack undo stack, clip linking, or track freeze/unfreeze. |
| **`exp.03_room_agnostic_song_analysis_chunk`** | `bind.room.analysis_trapped_in_lab`, `bind.ts.room_mirrored_directory_layout` | Extract `songStructure.ts` (+ `meterMap`, `tonalMap`, `partRelations`, `partReturn`) and `__xenSongParts` from `js-019-xen-room-lab` into a standalone lazy analysis chunk usable by Lab, Wave Editor, Multitrack, and agents. | 100% pass on `song_structure`, `meter_map`, `tonal_map`, `part_relations`, `song_parts`, `song_parts_edit`, and Lab **Taktometer** E2E. | Any `arch_check` Auditor 2 scope leak or > 15 KB net `index.html` size growth. |
| **`exp.04_dual_track_contract_test_migration`** | `bind.tests.vm_textual_source_slicing`, `bind.tooling.arch_check_hardcoded_file_lists` | Test-only pilot migrating 5 textual-slicing tests (`indexOf('function ...')`) to typed behavioral contract tests running side-by-side with the originals on identical fixtures. | New contract tests catch 100% of seeded mutations caught by legacy VM tests, AND remain green when internal legacy JS helpers are renamed. | Any defect caught by legacy VM test that slips past the new typed contract test. |
| **`exp.05_headless_recorder_and_rfl_controller`** | `bind.ui.react_hook_engine_ownership`, `bind.runtime.global_singletons` | Refactor Master Recorder hook (`Dve` in `03_recorder.js:969`) into a plain `createMasterRecorderController(deps)` factory consumed via `useSyncExternalStore` — mirroring `createLongPcmStreamPlayer` at `03_recorder.js:967`. | Bit-identical WAV/FLAC take export and identical `xensonar-master-long-sessions-v1` IndexedDB chunks between UI recording and headless controller calls. | Any React render-loop bug, stale ref on stop/export, or Web Audio node leak. |

---

## 4. Adaptive Integration Policy (*XIV Die Mäßigkeit*)

To ensure XenSonar achieves **maximum functional coherence with minimum premature commitment**, any architectural change moving from experiment to `main` must satisfy all six promotion gates:

1. **Invariant Preservation First:** Never trade away the 3 `essential` bindings (`bind.delivery.single_file_offline_blob_workers`, `bind.ts.branded_units_and_core_contracts`, `bind.audio.browser_gesture_and_param_physics`). Offline `file://` execution and RT audio safety are non-negotiable.
2. **Empirical Proof Over Orthodoxy:** Neither "preserve every historical JS symbol forever" nor "force every file into a rigid TS hierarchy" is accepted without measured benefit. A structural change graduates only when it demonstrably unlocks a freedom in Section 1 *and* passes its parity gate in Section 3.
3. **Behavioral Gates Replace Textual Locks:** Every time a subsystem gains typed behavioral contract tests (`exp.04`), retire its brittle textual-slicing VM test and replace hardcoded filename lists in `arch_check.cjs` with invariant-based size/safety rules so future evolution stays cheap.
4. **Branch-Harmony Timing:** Execute zero-conflict documentation, audit, and isolated adapter work (`exp.01`, `exp.02`, `exp.04`) first; schedule cross-cutting directory or manifest reorganizations (`exp.03`, TS capability-plane consolidation) only at synchronized branch convergence windows.
5. **Audit Unknowns Before Touching Them:** Resolve `ununderstood` boundaries (`bind.room.opaque_generated_variante` via `tools/variante/` audit) empirically before wrapping or refactoring them.
6. **Always Keep an Exit Ramp:** Every promoted abstraction must stay small, typed, and removable if a cleaner synthesis emerges in a later phase.
