# XenSonar — Phase III Empirical Audit: Native C++20 Audio Core (`libxg`), Web-to-Native Bridge, Dual Desktop Hosts & CLAP Layer

> **Why This Area Was Underexposed:** Phases I and II mapped the browser-side web application (`src/`, `index.html`, `source-manifest.json`), explicitly flagging Desktop/Native bridges as unverified (`EVIDENCE.md §2.2`). Phase III audits the **other half of XenSonar** sitting in `native/` — **96 files, 46,635 lines, 1,890.6 KB (~1.89 MB)** — together with the **32 `src/` files** that dynamically switch between JS fallback and native C++ offload.  
> **Companion Machine-Readable Dataset:** [`native_audit.json`](./native_audit.json)  
> **Isolation Guarantee:** Zero repository runtime, test, C++, or build files were modified. All C++20 builds and binary tests ran inside an ephemeral `/tmp` directory that was deleted immediately after measurement (`index.html` SHA-256 unchanged: `a6e3abf0afe23f4dbb3774ad1b50b099efffe405f2b21159a2ae6a8cd1bcca09`).

---

## 1. Architectural Discovery: XenSonar Is a Dual-Engine Hybrid, Not Just a Web App

Static inspection across `native/` and `src/` reveals a sophisticated five-layer hybrid architecture:

| Subtree | Files | Lines | Size | Architectural Role |
| :--- | :---: | :---: | :---: | :--- |
| **`native/graph/`** | `49` | `27,790` | `1,103.2 KB` | JUCE-free, exception-free C++20 audio core (`libxg`): real-time Web Audio graph replica, **13** native C++ AudioWorklet processors, **5** multi-core offline DSP kernels (`OfflinePool::global()`), portable C ABI (`xg_c_api.h`), and WASM linear-memory bridge (`xg_wasm_bridge.cpp`). |
| **`native/desktop/Source/`** | `31` | `9,596` | `410.3 KB` | JUCE native desktop shell: loopback `LocalServer` (ports `47613–47617`, **16** `/__xen_*` HTTP routes), `NativeAudioHost`, VST3/LV2/AU plugin rack (`RackWindow.cpp`), libFLAC encoding, and `--engine-only` headless sidecar mode. |
| **`native/desktop/Resources/`** | `5` | `4,042` | `187.4 KB` | Injected WebView bridges: `native_audio_shim.js` (2,144 lines — Web Audio API command compiler with pluggable transport), `desktop_bridge.js` (1,061 lines — `window.__XenDesktop`), `native_audio_transport.js` (699 lines), and `desktop_worklet_url_policy.js` (WebKitGTK bug 328050 `blob:`→`data:` rewriter). |
| **`native/desktop/electron/`** | `4` | `3,404` | `125.4 KB` | Chromium/Electron desktop shell that **spawns the JUCE binary with `--engine-only`** (`main.js:886`) for C++20 DSP / VST3 / libFLAC while using Chromium's own Web Audio and adding Electron-exclusive **Library Vault** filesystem sync (`library_vault.js`) and auto-updater (`updater_core.js`). |
| **`native/plugin/clap/`** | `6` | `1,711` | `59.4 KB` | Standalone JUCE-free **CLAP 1.2** multi-plugin bundle (`XenSonar.clap`) exporting both **XenSonar PsyLab** (`com.xensonar.psylab`) and **XenSonar Myzel-G** (`com.xensonar.myzelg`) directly from `libxg`. |
| **`native/dsp/`** | `1` | `92` | `4.9 KB` | Shared native FFT reference implementation (`xen_fft.cpp`). |

**Key Structural Insight for Future AI-Agent Harnesses:**  
Phases I and II showed that browser-side Tier-4 capabilities are locked behind React hooks (`Dve`, `useRootFollowLoop`, `Zke`). Phase III proves that **`native/graph/` (`libxg_nojsc`) ALREADY provides a browserless, UI-free, RT-safe, deterministic C++20 synthesis and offline-DSP core** (`xg_engine_submit_json`, `xg_engine_render_planar`, `xg_psylab_*`, `xg_myzel_*`, `xg_dsp_*`) — AND `native_audio_shim.js:14-15` already includes a pluggable **record transport** that turns Web Audio scenes into serializable command logs for offline rendering!

---

## 2. Live Experimental Results (18 Automated Runs, Zero Repo Changes)

To verify claims empirically rather than trusting comments or CMake files, we executed two live test campaigns directly in this sandbox.

### 2.1 Experiment A — Standalone C++20 `libxg_nojsc` + `XenSonar.clap` Compilation & 10-Suite Execution
All 18 `xg_core` translation units were compiled from scratch in `/tmp` using `g++ -std=c++20 -O2 -fPIC -fno-fast-math -ffp-contract=off -DXG_HAVE_JSC=0` (zero JUCE, zero JavaScriptCore), archived into `libxg_nojsc.a` (`2.6 MB`, **0 warnings, 0 errors**, `33.3 s`), linked into `XenSonar.clap` (`1,390,248` bytes = `1.33 MB`, `-DXENSONAR_CLAP_BUNDLE=1 -Wl,--no-undefined`), and verified across **all 10 official C++20 test suites**:

| # | C++20 Test Binary | Result | Runtime | Empirical Measurement |
| :-: | :--- | :---: | :---: | :--- |
| 1 | `xg_rt_callback_budget` | **PASS** | `6,136 ms` | Real-time audio-thread zero-allocation & callback budget green |
| 2 | `xg_offline_kernels` | **PASS** | `845 ms` | Stretch attack peak offset = `0` samples at `0.65x` and `1.5x`; formant power verified |
| 3 | `xg_fft_accel_contracts` | **PASS** | `373 ms` | SIMD/accelerated FFT backend contracts passed (`selected=3`) |
| 4 | `xg_offline_budget_and_protocols` | **PASS** | `1,294 ms` | **168,129** P14–P16 offline budget & binary protocol checks passed |
| 5 | `xg_core_abi_and_clap` + `dlopen(XenSonar.clap)` | **PASS** | `123 ms` | C ABI v1 + WASM flat stretch + live `dlopen` of both CLAP 1.2 plugins green |
| 6 | `xg_scheduled_targets` | **PASS** | `61 ms` | AudioParam timeline scheduling parity green |
| 7 | `xg_resource_lifetime` | **PASS** | `155 ms` | Deterministic engine/buffer teardown green |
| 8 | `xg_partial_render` | **PASS** | `65 ms` | Partial render-quantum accuracy green |
| 9 | `xg_fluid_p1_isolation` | **PASS** | `191 ms` | Fluid P1 isolation checks green |
| 10 | `xg_fluid_p2_workflow` | **PASS** | `104 ms` | Fluid P2 end-to-end workflow green |

**Takeaway:** **10/10 C++20 suites PASSED** without JUCE, without WebKitGTK, and without Chromium. `libxg_nojsc` is production-hardened and ready to serve as a standalone headless engine.

### 2.2 Experiment B — Node.js Native-Bridge, Parity & Architecture Guardrail Suite (8 Runs)

| Suite | Result | Runtime | Empirical Observation |
| :--- | :---: | :---: | :--- |
| `tests/cpp_core_abi_and_clap.test.cjs` | **PASS** | `140 ms` | JS/C++ PsyLab & Myzel parameter tables and CLAP contract verified |
| `tests/desktop_bridge_p10.test.cjs` | **PASS** | `261 ms` | Desktop bridge P10 contract verified |
| `tests/native_transport_order.test.cjs` | **PASS** | `178 ms` | Strict per-context native transport ordering verified |
| `tests/worklet_probe_p11a.test.cjs` | **PASS** | `86 ms` | Worklet probe P11A verified |
| `tests/arch_pilots_a01_a06.test.cjs` | **PASS** | `~18 s` | **17/17** A01–A06 architecture pilot checks passed (including XSPC v1 WASM spectrogram parity) |
| `tools/arch_guardrails.cjs` | **PASS** | `98 ms` | **5/5** architectural guardrails passed (`nonExecAdvisory` properly flags container snapshot mode bits) |
| `tests/desktop_live_latency.test.cjs` | **FAIL** | `605 ms` | **36/37 passed, 1 failed** (`:479` — `AssertionError: postinst must be executable`) |
| `tests/desktop_linux_parity.test.cjs` | **FAIL** | `24,789 ms` | **22/23 passed, 1 failed** (`:446` — `AssertionError: install.sh must be executable`) |

**Root Cause of Both Node Failures:** Neither failure is an audio or logic bug — both assert POSIX executable mode bits (`+x`) on Linux packaging scripts (`postinst`, `install.sh`), which are stripped by cloud/container workspace snapshots. Notably, `tools/arch_guardrails.cjs:165` already solved this cleanly with `nonExecAdvisory`, whereas these two desktop test suites still hard-fail (`bind.native.packaging_exec_bit_test_fragility`).

---

## 3. Five Verified Structural Findings & Contract Drifts

### 3.1 Contract Drift: `NATIVE_RPC_INVENTORY` (11 Routes) vs. `LocalServer.cpp` (16 Routes) — `[harmful]`
`src/ts/runtime/coreContracts.ts:8` documents Contract 5 as a *"complete 11-route `/__xen_*` inventory"*, and `NATIVE_RPC_INVENTORY` (`:431-442`) lists 11 routes. Empirical scanning of `native/desktop/Source/LocalServer.cpp:273-287,348-352` and `Main.cpp:978-1698` proves **16 routes** are actively served:

| Route | In `coreContracts.ts`? | `LocalServer.cpp` Limit | Primary Consumer |
| :--- | :---: | :---: | :--- |
| `/__xen_save`, `/__xen_encode_flac`, `/__xen_decode`, `/__xen_vst_render`, `/__xen_dsp_morph` (`XMRP`), `/__xen_dsp_extract` (`XEXT`), `/__xen_dsp_timbre` (`XTMB`), `/__xen_dsp_spectrogram` (`XSPC`) | Yes (8) | `512 MiB` | `desktop_bridge.js`, Wave Editor, Spectral Paint, Forge, FLAC Encoder |
| `/__xen_buffer`, `/__xen_blob`, `/__xen_dsp_stretch` (`XSTR`) | Yes (3) | `256 MiB` | `desktop_bridge.js`, `015c-xen-stretch-w01.js`, `libxg` |
| **`/__xen_dsp_cancel`** | **MISSING** | `64 KiB` | `015d-xen-wave-spectral-w01.js:392`, `Main.cpp:1500` |
| **`/__xen_pcm`** | **MISSING** | `16 MiB` | `desktop_bridge.js:566`, `Main.cpp:1167` |
| **`/__xen_rpc`** | **MISSING** | `16 MiB` | `electron/preload.js:76`, `Main.cpp:978` |
| **`/__xen_rpc_batch`** | **MISSING** | `16 MiB` | `electron/preload.js:77`, `Main.cpp:1035` |
| **`/__xen_selftest_trace`** | **MISSING** | diagnostic | `desktop_worklet_url_policy.js:18`, `desktop_selftest_runner.js:12` |

### 3.2 Portable C ABI & WASM Coverage Gap (3/5 Offline Kernels in C ABI, 1/5 in WASM Bridge) — `[contingent]`
While `LocalServer.cpp` and `arch_guardrails.cjs` Rule R4 (`:126`) unify all **5** offline DSP kernels under `OfflinePool::global()` and `xg_fft.h`:
- `native/graph/xg_c_api.h:201-213` only exports **3**: `xg_dsp_stretch_hybrid` (`XSTR`), `xg_dsp_morph_xmrp_v1` (`XMRP`), and `xg_dsp_spectrogram_xspc_v1` (`XSPC`). **`xg_timbre.cpp` (`XTMB`) and `xg_extract.cpp` (`XEXT`) have no C ABI entry points yet.**
- `native/graph/xg_wasm_bridge.cpp:24` only wraps **1**: `xg_wasm_stretch_flat`.

### 3.3 Dual Desktop Host Asymmetry (Electron + JUCE Sidecar vs. JUCE WebView) — `[contingent]`
- **Electron (`native/desktop/electron/main.js:886`)** runs Chromium's native Web Audio directly (no WebKitGTK audio bugs, no `native_audio_shim.js` overhead) and spawns the JUCE binary with `--engine-only` solely for native C++20 DSP, libFLAC, and VST3/LV2/AU hosting. However, **Library Vault filesystem sync** (`desktop_bridge.js:863-870`) is gated on `window.__xenDesktopRuntime === 'electron'` and returns `Promise.resolve(null)` under JUCE WebView.
- **JUCE WebView** carries both `desktop_worklet_url_policy.js` (to work around WebKitGTK bug 328050 on Linux) and the 2,144-line `native_audio_shim.js` + 699-line `native_audio_transport.js` stack to reroute Web Audio API calls into `libxg`.

### 3.4 Parallel JS-vs-C++20 DSP Maintenance Surface (13 Worklets + 5 Offline Kernels) — `[contingent]`
Cross-referencing every `registerProcessor(...)` in `src/` against `isNativeWorkletName` (`native/graph/xg_native_worklets.cpp:4610-4625`) and `kNativeWorkletNames` (`xg_c_api.cpp:23-37`):
- **13/13** production AudioWorklets have parallel C++20 implementations (`xensonar-raw-resident-v1`, `xen-drum-voices`, `xen-bass-voices`, `xensonar-eq-live-v2`, `xensonar-particle-resident-v1`, `xen-nodal-hold-pcm-nh01`, `xen-lane-time-pitch-v1`, `xen-material-phase-v1`, `xensonar-myzel-g`, `xen-psylab-v1`, `xensonar-master-pcm-v2`, `xensonar-stems-pcm-v1`, `xen-mt-capture`).
- Only **3** JS-only worklets lack C++ twins: `xensonar-c11-host` (`src/audio/entrophon/02_worklet_and_voice_backend.js:8`), `xensonar-wave-starter-shadow-pilot` (`src/audio/04_wave_worklet.js:20`), and `xensonar-blob-worklet-smoke-probe` (`src/runtime/instrument/02_observation_and_sample_storage.js:1579`).
- **Implication:** Any protocol change in a JS worklet must be manually mirrored in C++ (as noted explicitly at `xg_c_api.cpp:42`: *"Exact mirror of PARAMS in src/post-oct/034-xen-room-psylab.js"*). Long-term, `libxg` compiled to WebAssembly (`wasm32`) is the only architectural path that can collapse this dual maintenance burden into a single DSP source of truth while still honoring XenSonar's offline `file://` single-file delivery!

### 3.5 `libxg` Is an Essential Architectural Asset — `[essential]`
Unlike contingent room couplings on the web side, `native/graph/` (`CORE-ABI-01`) exhibits the exact properties sought by *Maximum functional coherence, minimum premature commitment*: zero UI dependency, zero JUCE dependency, strict RT safety, deterministic offline rendering, binary state snapshots, and clean C ABI reuse across Desktop, CLAP 1.2, and WASM.

---

## 4. Proposed Actionable Next Steps & Five Reversible Experiments `[PROPOSED — NOT IMPLEMENTED]`

| Experiment ID | Target Finding | Concrete Proposal | Parity Gate | Rollback Trigger |
| :--- | :--- | :--- | :--- | :--- |
| **`exp.n01_unify_native_rpc_contract_16_routes`** | `bind.native.rpc_inventory_drift_11_vs_16` | Add the 5 missing routes (`/__xen_dsp_cancel`, `/__xen_pcm`, `/__xen_rpc`, `/__xen_rpc_batch`, `/__xen_selftest_trace`) + exact byte limits to `NATIVE_RPC_INVENTORY` and add a static parity check against `LocalServer.cpp`. | `arch_pilots_a01_a06.test.cjs` validates 16/16 routes against `LocalServer.cpp:273-287` and `:348-352`. | Any legacy test hardcoding `NATIVE_RPC_INVENTORY.length === 11`. |
| **`exp.n02_complete_c_abi_timbre_extract`** | `bind.native.c_abi_offline_kernel_gap` | Export `xg_dsp_timbre_xtmb_v1` and `xg_dsp_extract_xext_v1` in `xg_c_api.h` + flat helpers in `xg_wasm_bridge.cpp`, reaching 5/5 offline kernel parity across Desktop, WASM, and CLI. | All 10 C++20 suites + new `XTMB`/`XEXT` round-trips match `Main.cpp` output bit-for-bit. | Any break to existing `XG_C_API_VERSION 1` structs or > 20 KB WASM footprint growth. |
| **`exp.n03_browserless_libxg_agent_renderer`** | `bind.native.libxg_clean_headless_core` | Build a small CLI/agent render probe around `libxg_nojsc` + `xg_render` (accepting recorded `native_audio_shim.js` JSON graphs or direct PsyLab/Myzel/stretch/morph commands) to synthesize real XenSonar stereo WAVs headlessly in `< 200 ms` without Chromium. | Rendered WAV matches Chromium Web Audio A/B tolerance and passes `xg_rt_callback_budget`. | Worklet initialization divergence between browser JS and C++20 native worklets. |
| **`exp.n04_single_source_param_schema_codegen`** | `bind.native.parallel_js_cpp_dsp_duplication` | Extend `cpp_core_abi_and_clap.test.cjs` to cross-verify MessagePort field schemas across all 13 native worklets (not just PsyLab/Myzel `PARAMS`), catching JS-vs-C++ drift automatically on every commit. | 100% schema match across JS `registerProcessor` hosts and `xg_native_worklets.cpp`. | False positives from intentionally desktop-only diagnostic fields. |
| **`exp.n05_snapshot_aware_exec_bit_policy`** | `bind.native.packaging_exec_bit_test_fragility` | Align `desktop_live_latency.test.cjs:479` and `desktop_linux_parity.test.cjs:446` with `arch_guardrails.cjs:165` (`nonExecAdvisory` in snapshot containers, strict fail when `XEN_STRICT_PACKAGING=1`). | Both suites reach 100% green (`37/37` and `23/23`) in cloud snapshots while staying strict in release CI. | Any real Linux DEB/installer permission regression bypassing release CI. |
