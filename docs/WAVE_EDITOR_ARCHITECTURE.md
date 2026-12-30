# Wave Editor (W01 + Spectral Paint) — Architecture & Contract Map

This document is the **machine-scannable architectural reference** for the Wave Editor subsystem. It defines module boundaries, dependency directions, state ownership, semantic units, and verification commands so any engineer or coding model can safely patch the Wave Editor without scanning unrelated rooms.

---

## 1. Layered Dependency Graph (Top-Down Only)

Dependencies flow strictly **downward** (higher layers consume lower layers; lower layers never depend on UI/DOM):

```
Layer 0 · Semantic Contracts & Units (TypeScript, tsc --noEmit)
  ├─ src/ts/wave/waveContracts.ts       -> __XenWaveContracts (branded units + validators)
  └─ src/ts/wave/wave.d.ts              -> Compile-time interfaces for all Wave Editor boundaries

Layer 1 · Core PCM, Document Model & Persistence (Zero DOM)
  ├─ src/post-oct/015-xen-wave-editor-w01-modules.js     -> __XenWaveCoreW01 (WaveDocument, undo/redo, WAV/project codec)
  └─ src/post-oct/015d-xen-wave-material-store-w01.js    -> __XenMaterialStore (IndexedDB/memory drafts, links, recipes)

Layer 2 · Pure Offline DSP Engines (Zero DOM, Worker-Safe)
  ├─ src/post-oct/015c-xen-wave-mod-w01.js               -> __XenWaveModW01 (@ts-check JSDoc verified)
  ├─ src/post-oct/015c-xen-wave-repair-w01.js            -> __XenWaveRepairDSP (declick/declip/dehum/denoise)
  ├─ src/post-oct/015c-xen-wave-structure-w01.js         -> __XenWaveStructureDSP (blueprint & arrangement transfer)
  ├─ src/post-oct/015c-xen-wave-dsp-w01.js               -> __XenWaveDSPW01 (offline FX chain + worker host)
  ├─ src/post-oct/015c-xen-stretch-w01.js                -> __XenStretch / __XenStretchAsync (pitch & time stretch)
  └─ src/post-oct/015b-xen-wave-analysis.js              -> Audio analysis (pitch/tempo/loudness/spectrum report)

Layer 3 · Wave Editor UI Shell & Transfer (DOM + Canvas)
  ├─ src/post-oct/015d-xen-wave-spectral-w01.js          -> __XenWaveSpectral (spectrogram tile renderer)
  ├─ src/post-oct/015d-xen-wave-spectral-wasm-pilot.js   -> __XenSpectralWasmPilot (optional WASM STFT pilot)
  ├─ src/post-oct/015d-xen-wave-ui-w01.js                -> Editor core, shortcuts, workspace/scratchpad, pointer entry
  ├─ src/post-oct/015d-xen-wave-ui-overlays-and-edits-w01.js -> Canvas geometry, overlays, edit pipeline, context menus
  ├─ src/post-oct/015d-xen-wave-ui-fx-and-transport-w01.js   -> Dialog shell, viewport, FX chain UI, VSync playheads
  ├─ src/post-oct/015d-xen-wave-ui-transfer-and-analysis-w01.js -> Send/export popover, preview, WAV/FLAC, Pitch/Time, Detail Repair and Structure Blueprint capture/import.
  ├─ src/post-oct/015d-xen-wave-ui-structure-and-project-w01.js -> Structure Transfer studio, Analysis dialog, .xenwave Project I/O, __XenWaveUIW01
  └─ src/post-oct/015d-xen-wave-golden-fx-w01.js         -> __XenWaveGoldenFx

Layer 4 · Spectral Paint, Multi-Layer Morph & Material Graph
  ├─ src/post-oct/015d-xen-wave-spaint-core-w01.js       -> __XenSpectralPaintCore (worker-serialized STFT warp/morph DSP)
  ├─ src/post-oct/015d-xen-wave-spaint-layers-w01.js     -> __XenSpectralLayers (layer stack, blend, column-span composite)
  ├─ src/post-oct/015d-xen-wave-material-graph-w01.js    -> __XenMaterialGraph (dirty spans, cache keys, portable recipes)
  ├─ src/post-oct/015d-xen-wave-spaint-w01.js            -> SpectralPaint lifecycle, toolbar/params, FX brush, Harmony Grid
  ├─ src/post-oct/015d-xen-wave-spaint-ui-controls-w01.js-> Dock UI, worker spawner, grid preview controls
  ├─ src/post-oct/015d-xen-wave-spaint-donor-and-partials-w01.js -> Rhythm grid, Extract/Donor brush, Partials editor
  ├─ src/post-oct/015d-xen-wave-spaint-stamps-and-render-w01.js  -> Stamp library, Perspective Warp, Loupe, Render/Morph engine
  ├─ src/post-oct/015d-xen-wave-spaint-strokes-and-overlay-w01.js-> Strokes, Undo/Redo/Apply, Spectrogram overlay
  ├─ src/post-oct/015d-xen-wave-spaint-layers-ui-w01.js  -> Layers dock, material recipe library, clip auto-draft
  └─ src/post-oct/015d-xen-wave-spaint-cursor-and-layers-w01.js  -> Fast-sprite/Chaos-Star cursors, Layer bridge, __XenSpectralPaint
```

---

## 2. Semantic Unit Invariants (Never Mix Implicitly)

All typed Wave Editor boundaries (`src/ts/wave/waveContracts.ts`) distinguish numeric units via compile-time brands:

| Branded Type | Unit / Domain | Controlled Conversion |
|---|---|---|
| `AudioSeconds` | Seconds (`>= 0`) | `secondsToSamples(sec, sr)`, `secondsToMs(sec)` |
| `Milliseconds` | Milliseconds (`>= 0`) | `msToSeconds(ms)` |
| `SampleIndex` | Integer frame offset (`>= 0`) | `samplesToSeconds(idx, sr)` |
| `SampleCount` | Integer frame length (`>= 0`) | `clampSampleRange(start, end, totalFrames)` |
| `SampleRateHz` | Sample rate in Hz (`8000..384000`) | `asSampleRateHz(v)` |
| `FrequencyHz` | Positive acoustic Hz (`> 0`) | `asFrequencyHz(v)` |
| `Decibels` | Level in dB (`-144..+36`) | `asDecibels(v)` |
| `NormalizedUnit` | Clamped `[0, 1]` | `asNormalizedUnit(v)` |
| `GridColumnIndex` / `GridRowIndex` | Spectral Paint grid cell indices | Integer bounds inside `[0, cols)` / `[0, ROWS)` |

---

## 3. Single-Owner State Matrix

| State | Single Owner | Critical Invariant |
|---|---|---|
| Active PCM document & undo/redo | `__XenWaveCoreW01` (`Editor.doc`) | Immutable `WaveDocument`; every edit increments `revision`; never mutate `Float32Array` channels in-place on a published revision. |
| Spectral Paint layers & morph fields | `SpectralPaint` + `__XenSpectralLayers` | Composite buffers are reused in-place (`compositeLayersColumns`); strokes must abort cleanly on `resetInteractionState` / pointer cancel / `blur`. |
| Draft & Recipe persistence | `__XenMaterialStore` + `__XenMaterialGraph` | Drafts are keyed by clip key + audio fingerprint (`loadVerifiedClipDraft`); stale fingerprints are never silently applied. |
| Preview `AudioContext` & playheads | `Editor` + `__XenVisualClock` + `__XenAudioSafety` | Every audition output routes through `__XenAudioSafety.getSafeDestination`; playheads advance via `__XenVisualClock` and stop cleanly on close/abort. |
| Worker serialization (`spaint-core`) | `015d-xen-wave-spaint-core-w01.js` | Kept single-file intentionally because `root.__XenSpectralPaintCoreSource` serializes `makeSpectralPaintCore.toString()` directly into Web Workers. |

---

## 4. Fast Verification Loop (< 15 seconds)

```bash
npm run typecheck:wave
node --test tests/wave_editor_ts_contracts.test.cjs tests/wave_editor_audit_hardening.test.cjs tests/wave_editor_dsp_upgrades.test.cjs tests/wave_editor_persistence_and_dsp_patch1.test.cjs tests/wave_repair.test.cjs tests/playhead_sync_and_fluidity.test.cjs
node tools/build.cjs && node tools/build.cjs --check && npm run check:arch
```
