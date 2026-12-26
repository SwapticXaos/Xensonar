# XenSonar Architectural Binding & Degrees-of-Freedom Audit (2026-12-26)

> **Guiding Principle:** *Maximum functional coherence, minimum premature commitment.*
> Generated from empirical static analysis via `node tools/binding_audit.cjs` on top of `main` (`b2526b0`) + TS-MOD-49.

---

## 1. Empirical Baseline Snapshot

| Dimension | Measured Value | Classification |
|---|---|---|
| Non-vendor JS/TS source files | **481 files** (57 manifest TS = **1,028.1 KB / 7.4%**, 407 manifest JS = **12,844.9 KB**) | Active transition |
| Global write symbols (`window.*` / `globalThis.*`) | **131 total** (**129** single-owner, **2** lazy-chunk dispatch stubs, **0** multi-owner collisions) | Healthy — preserve |
| Pure TS boundary hygiene | **74 TS files**, **0 global writes**, **1 DOM query** | Strong — preserve |
| IndexedDB entry points (`indexedDB.open`) | **2 sites** (`versionedStore.ts` + IDB catalog) | Consolidated |
| Runtime-environment binding sites | `AudioWorkletNode`: **14**, `addModule`: **13**, `Blob Worker`: **24**, `OfflineAudioContext`: **27**, `Desktop Bridge`: **6** | Needs explicit probing |
| Discoverable Capability Surface (`TS-MOD-49`) | **6 built-in reversible capabilities** via `__XenRuntimeHygiene.capabilities()` | Newly unbound |

---

## 2. Classification of Real Bindings

### A. Essential / Productive Bindings (Preserve & Cultivate)
- **Single-owner global discipline:** 0 accidental multi-writer collisions across all 481 non-vendor files.
- **Unified `AudioContext` / `RoomBus` / `versionedStore` boundaries:** cross-room handoffs use `roomBus` mailboxes without polling loops; IndexedDB schema truth is enforced by `XEN_IDB_CATALOG`.
- **Pure TS runtime & Forge/Wave modules:** 74 TS files with 0 global writes — directly testable in Node and portable across Web, Desktop, and future harnesses.

### B. Runtime Hard-Bindings Without Fallback (Make Explicit, Never Silent)
| Live Audio Engine | Required Host APIs | Fallback | Sandbox Behavior |
|---|---|---|---|
| **Particles** | `AudioContext` | Native Web Audio | Ready |
| **Drums** | `AudioContext` (+ optional `AudioWorklet`) | `__drumLegacySynth` | Fallback active (timer jitter may pump dynamics) |
| **Classic Synth** | `AudioContext` (+ optional C11 `AudioWorklet`) | `OscillatorNode` | Fallback active |
| **Psy Lab** (`Barber Spiral`) | `AudioContext` + `AudioWorklet` | **None** | **Blocked** (was silent without diagnostic report) |
| **Nodal** (`troodle`) | `AudioContext` + `AudioWorklet` + `Blob Worker` | **None** | **Blocked** (was silent without diagnostic report) |
| **Song Structure** | `Float32Array` (+ optional `Blob Worker`) | Main-thread direct | Fallback active |

**Action implemented (`TS-MOD-49`):** Passive load-failure telemetry in `src/startup/02_runtime_hygiene.js` + `probeRuntimeEnvironment()` exposed via `__XenRuntimeHygiene.environmentReport()` and `runtime.probeEnvironment`, making sandbox blocks immediately observable to both humans and agents.

### C. High-Leverage Unbinding Candidates (Room-Bound JS vs. Pure Capabilities)
Measured by `tools/binding_audit.cjs` (`roomAndBundleLeverage`):
1. `js-010-main-bundle`: 6,687.7 KB JS / 979.8 KB TS (12.8% TS)
2. `js-019-xen-room-lab`: 1,208.8 KB JS / 16.9 KB TS (1.4% TS)
3. `js-015d2-xen-chunk-wave-spaint`: 865.0 KB JS / 0% TS
4. `js-018-xen-room-canonical`: 690.8 KB JS / 0% TS
5. `js-015d-xen-chunk-wave-editor-ui`: 518.8 KB JS / 0% TS
6. `js-019d-xen-chunk-forge-engines`: 443.7 KB JS / 0% TS

---

## 3. Non-Committal Unbinding Strategy (Next Reversible Increments)

1. **Keep rooms sovereign:** Rooms remain musical environments with their own UX; pure musical operations are progressively exposed through reversible capabilities (`CapabilityRegistry.register` returns a disposer) rather than rewriting rooms around a rigid framework.
2. **Expand capability coverage strictly on demand:** Next natural read/pure candidates are `wave.analyzeStructure` (via `src/ts/wave/songStructure.ts`), `forge.renderStamp` (via `spectralStampLibrary.ts`), and `nodal.compilePlan` (via `src/nodal/01_instrument_model.js`), each added only with parity tests and zero UI coupling.
3. **Re-run `node tools/binding_audit.cjs`** after each refactoring wave to track whether real degrees of freedom increased without introducing new multi-owner global collisions or TS DOM/window leaks.
