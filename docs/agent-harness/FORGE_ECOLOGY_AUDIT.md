# XenSonar — Phase IV Empirical Audit: Spectral Forge Multi-Engine Resynthesis & Dual-Donor Ecology

> **Why This Area Was Underexposed:** Phase I mapped Spectral Forge only at a 5-capability surface level (`CAPABILITY_MAP.md`), explicitly flagging the Dual Donor A+B Workbench and internal Forge engine interactions as under-examined (`EVIDENCE.md §2.2`). Phase IV audits the entire Spectral Forge subsystem — **139 files, 49,949 lines, 2,107.5 KB (~2.11 MB)** spanning **15 subdirectories under `src/forge/`**, `src/app/forge/`, `src/ts/forge/`, `src/05_dual_donor.js`, `src/rooms/04_lab_dual_donor_workbench.js`, and `src/rooms/00_dual_aligned_dsp.js`.  
> **Companion Machine-Readable Dataset:** [`forge_audit.json`](./forge_audit.json)  
> **Isolation Guarantee:** Zero runtime, manifest, test, or style files were modified (`index.html` SHA-256 unchanged: `a6e3abf0afe23f4dbb3774ad1b50b099efffe405f2b21159a2ae6a8cd1bcca09`).

---

## 1. Topology & Eager-vs-Lazy Boot Footprint Across 7 Manifest Sections

Spectral Forge is the single largest domain cluster in XenSonar's JavaScript/TypeScript codebase, distributed across **7** `source-manifest.json` sections (136 manifest-listed files + 2 ES-import-only TS modules + `src/rooms/00_dual_aligned_dsp.js`):

| Manifest Section | Mode | Files | Size | Primary Contents |
| :--- | :---: | :---: | :---: | :--- |
| **`js-010-main-bundle`** | **Eager** | `38` | **`890.0 KB` (43.0%)** | `src/app/forge/` (553.5 KB), `src/ts/forge/` (159.5 KB), `src/forge/editor/` partial, `01_rich_transfer_dsp.js`, lazy proxies, `src/05_dual_donor.js` |
| **`js-019d-xen-chunk-forge-engines`** | Lazy | `61` | `443.3 KB` | `module_bundle/` (23 files), `original/` + `revised/` Gestalt/Material, `hybrid/`, `dsp/` (Pure Dieter), `dual/` router, `workbench/`, `99_forge_engines_init.js` |
| **`js-019f-xen-chunk-forge-hearing-ui`** | Lazy | `9` | `395.7 KB` | Hearing Workbench dialog, donor routing & method selection UI |
| **`js-019c-xen-chunk-forge-fractalia`** | Lazy | `17` | `113.6 KB` | Fractalia F2/F3/F4 core, relational renderer, material atlas, donor ecology, material worker |
| **`js-019a-xen-chunk-forge-stamps`** | Lazy | `2` | `98.5 KB` | Stamp Atlas 2026 deflated Base64 data bridge |
| **`js-019-xen-room-lab`** | Lazy | `2` | `87.3 KB` | `04_lab_dual_donor_workbench.js` (66.2 KB) + Rich Transfer Lab UI *(plus `00_dual_aligned_dsp.js`)* |
| **`js-019b-xen-chunk-forge-emilia`** | Lazy | `7` | `42.0 KB` | Emilia Nodal Carrier (`emilia-hx-reciprocal-v4`), network color, preview worker |

**Boot-Weight Finding:** Although 6 lazy chunks successfully defer **`1,180.3 KB` (57.0%)**, **`890.0 KB` (43.0%)** of Forge code still executes eagerly inside `js-010-main-bundle` on initial page load even when a user never opens Spectral Forge.

---

## 2. The Eight Coexisting Resynthesis Engine Lineages

Unlike a single monolithic synthesizer, Spectral Forge is an **ecology of eight overlapping synthesis & donor-transfer engines** unified behind lazy proxies (`00_forge_engines_lazy_proxy.js`, `00_emilia_lazy_proxy.js`, `00_fractalia_lazy_proxy.js`, `00_atlas_lazy_proxy.js`):

| Engine Lineage | Location | Files / Lines / Size | Chunk Owner | Worker Spawner |
| :--- | :--- | :---: | :--- | :--- |
| **1. Klanggestalt & Material (Revised F3.56.30)** | `src/forge/revised/` | `2` / `1,015` / `44.9 KB` | `forge-engines` | `dsp/03_pcm_worker.js` -> `lifecycle/01_offline_jobs.js` |
| **2. Klanggestalt & Cecilia (Original Revision)** | `src/forge/original/` | `5` / `808` / `46.4 KB` | `forge-engines` | Serialized into `__F352WorkerScript()` (`99_forge_engines_init.js:22`) |
| **3. Hybrid Combination / Cecilia Pipeline** | `src/forge/hybrid/` | `10` / `825` / `46.4 KB` | `forge-engines` | `lifecycle/01_offline_jobs.js` |
| **4. Pure Dieter & Polytrace** | `src/forge/dsp/` | `6` / `748` / `37.5 KB` | `forge-engines` | `dsp/08_pure_dieter_worker.js` |
| **5. Dual Donor A+B (`aligned`)** | `src/forge/dual/` + `00_dual_aligned_dsp.js` | `3+1` / `110+` / `5.8+ KB` | `forge-engines` **+ `room-lab`** | `lifecycle/01_offline_jobs.js` |
| **6. Emilia Nodal Carrier (`hx-reciprocal-v4`)** | `src/forge/emilia/` | `8` / `612` / `39.7 KB` | `forge-emilia` | `emilia/06_preview_worker.js` |
| **7. Fractalia Relational Material & Atlas** | `src/forge/fractalia/` | `18` / `1,145` / `114.5 KB` | `forge-fractalia` | `fractalia/11_material_runtime.js` |
| **8. Rich Transfer (Passage Implant)** | `src/forge/rich_transfer/` | `4` / `1,656` / `61.6 KB` | `main` + `forge-engines` + `room-lab` | `rich_transfer/02_rich_transfer_ui.js` |

**Hidden Positive Discovery — `globalThis.__SpectralForgeF35`:**  
`src/forge/00_forge_engines_lazy_proxy.js:22` ALREADY defines a lazy getter `globalThis.__SpectralForgeF35` that loads `js-019d-xen-chunk-forge-engines` on demand and returns the unified engine registry (`src/forge/99_forge_engines_init.js:73-130`, `version: "F3-56.43"`): `klanggestalt`, `planner`, `analysisCache`, `hybrid`, `combination`, `sourceGrains`, `onsetEvidence`, `workbench`, `master`, `dualDonor`, `articulation`, `donorField`, `variants`, `analyze`, `prepareDonor`, `runtime`, `store`, `engine`, `prepareCache`, `saveExperiment`, `restoreExperiment`. Paired with `src/forge/hybrid/03_render_pipeline.js` (*"adapters consume a frozen job; no store or engine reads inside a render"*) and `globalThis.createRichTransferDSP` (`01_rich_transfer_dsp.js:885`), Forge already has a **productive headless core**.

---

## 3. Live Experimental Results: 18/18 Forge & Donor Test Suites Passed

Out of **55** Forge-related Node tests in `tests/` (`54` in `GREEN_NODE_TESTS.txt`, plus `tests/forge_pink_transfer.test.cjs` outside it), we executed **18 core engine, donor, worker, dual-donor, and TS parity suites** live (zero repo edits):

| Suite | Result | Runtime | Empirical Observation |
| :--- | :---: | :---: | :--- |
| `tests/donor_analysis_p16.test.cjs` | **PASS** | `6,942 ms` | Donor analysis P16 contracts green |
| `tests/dual_donor_aligned.test.cjs` | **PASS** | **`26,217 ms`** | **10/10** subtests green; subtest 10 explicitly confirms factory registers from Lab room |
| `tests/forge_emilia_carrier_worker.test.cjs` | **PASS** | **`37,573 ms`** | **3/3** subtests green (cache hits + immediate abort on gesture restart); slowest Forge test |
| `tests/forge_snapshot_plan.test.cjs` | **PASS** | `4,994 ms` | Snapshot & carrier plan parity green |
| `tests/forge_rich_transfer.test.cjs` | **PASS** | `3,028 ms` | Living Stereo Passage × Carrier DSP green |
| `tests/ts_mod27_28_spektral_synthese_donor_atlas_parity.test.cjs` | **PASS** | `2,161 ms` | SpektralSynthese & DonorTimbreAtlas TS parity green |
| `tests/ts_mod46_spectral_stamp_library_parity.test.cjs` | **PASS** | `1,066 ms` | SpectralStampLibrary TS parity green |
| `tests/forge_interpretations.test.cjs` | **PASS** | `911 ms` | Interpretation engine suite green |
| `tests/forge_ts_contracts.test.cjs` | **PASS** | `856 ms` | Forge TS contracts green |
| `tests/forge_pink_transfer.test.cjs` | **PASS** | `505 ms` | **8/8** subtests green — currently **missing from `GREEN_NODE_TESTS.txt`** |
| 8 fast suites (`carrier_support`, `hybrid_playback`, `snapshot_budget`, `transfer_passage`, `transfer_transport`, `workshop_draft`, `ts_mod47`, `ts_mod48`) | **PASS (8/8)** | `105–337 ms` | All fast contract & reducer parity checks green |

**Runtime Skew Observation:** Just two suites (`forge_emilia_carrier_worker` `37.6 s` + `dual_donor_aligned` `26.2 s`) account for **`63.8 s` (~75%)** of the total runtime across all 18 suites (`~85.5 s`), whereas 12 of the 18 suites complete in under `1 s` each.

---

## 4. Six Audited Structural Bindings in Spectral Forge

1. **`bind.forge.dual_donor_inverted_room_dependency` (`harmful`, reversibility: `high`):**  
   `__F35636DualDSP` lives in `js-019d-xen-chunk-forge-engines` (`src/forge/dual/01_dsp_and_worker.js:4-6`) and is exposed on `__SpectralForgeF35.dualDonor`, **yet its aligned factory only registers when `js-019-xen-room-lab` loads** (`src/rooms/00_dual_aligned_dsp.js:257`). Any headless caller invoking `__SpectralForgeF35.dualDonor.render(...)` without mounting Lab UI crashes with `'The Dual Donor renderer is not loaded.'`
2. **`bind.forge.cjs_in_manifest_module_bundle` (`contingent`, reversibility: `medium`):**  
   `src/forge/module_bundle/` (`01_entry.js` .. `99_close.js`, **23 files, 3,527 lines, 166.6 KB**) is a hand-split CommonJS object literal preserving legacy TS virtual require paths (`./module-source/src/features/l3lab/spectralForge/donorV2/...`). Worse, `99_close.js:7-15` serializes its own micro-`require` loader via `.toString()` (`carrierSupportWorkerSource`) to bootstrap 3 modules inside inline Workers.
3. **`bind.forge.dual_revision_original_vs_revised` (`obsolete`, reversibility: `high`):**  
   While WAVE-4 already collapsed `original/03_gestalt_material.js` into a 4-line alias to `revised/01_material.js`, `original/04_gestalt.js` (490 L) and `original/06_cecilia.js` (70 L) remain wired into `__SpectralForgeF35.variants.original` AND serialized alongside revised DSP inside `__F352WorkerScript()` (`99_forge_engines_init.js:18-24`) on every hybrid worker run. *(Note also a minor doc drift in `99_forge_engines_init.js:4` claiming it belongs to `js-010-main-bundle` when it actually builds inside `js-019d-xen-chunk-forge-engines`.)*
4. **`bind.forge.eager_boot_bloat_890kb` (`contingent`, reversibility: `medium`):**  
   `890.0 KB` (43.0% of Forge) still loads eagerly in `js-010-main-bundle`. Meanwhile `src/05_dual_donor.js` (118 lines in `js-010-main-bundle`) consists of 25 empty `/* xen-lazy:lab */` tombstones followed by `__xenStarterRenderDemo` (`:88`), which belongs to the Live Room starter demo rather than Dual Donor.
5. **`bind.forge.five_worker_factories_and_legacy_keys` (`contingent`, reversibility: `high`):**  
   Five independent files inside `src/forge/` manually spawn `new Worker(URL.createObjectURL(new Blob(...)))` instead of sharing `__xenCreateInlineWorker` (only 3 of 5 prepend `__XenFFT.workerSource()`). Storage state is equally layered: Emilia probes **9** chained legacy `localStorage` keys (`01_nodal_carrier.js:51`) and Fractalia maintains `00_legacy_f2.js` alongside its dedicated IndexedDB (`xensonar.fractalia.material-experiments`).
6. **`bind.forge.clean_frozen_job_and_f35_facade` (`productive`, reversibility: `high`):**  
   `src/forge/hybrid/`'s frozen-job pipeline, `createRichTransferDSP`, and `__SpectralForgeF35` represent a proven, zero-DOM orchestration standard that should be preserved and extended as the convergence target.

---

## 5. Five Reversible Experiments for Phase IV `[PROPOSED — NOT IMPLEMENTED]`

| Experiment ID | Target Binding | Proposal | Empirical Parity Gate | Rollback Trigger |
| :--- | :--- | :--- | :--- | :--- |
| **`exp.f01_move_dual_donor_factory_to_forge_engines`** | `bind.forge.dual_donor_inverted_room_dependency` | Move `src/rooms/00_dual_aligned_dsp.js` from `js-019-xen-room-lab` into `js-019d-xen-chunk-forge-engines` so `__SpectralForgeF35.dualDonor` works headlessly without Lab UI. | `dual_donor_aligned.test.cjs` (10/10), `arch_check.cjs` Auditor 2 (0 scope leaks), Lab Dual Donor E2E green. | Any Lab boot or Dual Donor session-restore regression. |
| **`exp.f02_retire_original_gestalt_cecilia_comparison`** | `bind.forge.dual_revision_original_vs_revised` | Route legacy `variantRevision === 'original'` recipes cleanly to `revised` (mirroring `DUAL-ALIGN`) and drop ~46 KB of duplicate `original/` DSP from `__F352WorkerScript()`. | `forge_hybrid_playback`, `forge_interpretations`, `forge_snapshot_plan` pass with identical revised PCM. | Any active UI A/B comparison toggle still requiring `variantRevision === 'original'`. |
| **`exp.f03_promote_module_bundle_to_native_ts_esbuild`** | `bind.forge.cjs_in_manifest_module_bundle` | Migrate the 23-file `module_bundle/` CJS literal back to native ES TypeScript modules in `src/ts/forge/` bundled by `tools/ts_module.cjs`, retiring the `.toString()` micro-loader. | `donor_analysis_p16`, `forge_carrier_support`, and `ts_mod25/30/31` produce bit-identical carrier/donor plans. | Any `file://` worker serialization failure or > 10 KB `index.html` growth. |
| **`exp.f04_unify_five_forge_workers_and_split_starter_demo`** | `bind.forge.five_worker_factories_and_legacy_keys`, `bind.forge.eager_boot_bloat_890kb` | Route all 5 Forge worker spawners through `__xenCreateInlineWorker` and relocate `__xenStarterRenderDemo` out of `src/05_dual_donor.js`. | All 18 Forge suites pass with 0 leaked Blob URLs under rapid gesture cancellation. | Any worker boot failure on `file://` or Linux WebKitGTK. |
| **`exp.f05_promote_pink_transfer_and_fast_lane_forge_ci`** | `bind.forge.clean_frozen_job_and_f35_facade` | Promote `tests/forge_pink_transfer.test.cjs` (8/8 pass, `505 ms`) into `GREEN_NODE_TESTS.txt` and separate fast contract checks (`< 1 s`) from heavy 64 s worker DSP fixtures in local dev loops. | `arch_guardrails.cjs` R5 passes cleanly; full CI continues running all 55 Forge tests. | Any heavy DSP regression skipped in release verification. |
