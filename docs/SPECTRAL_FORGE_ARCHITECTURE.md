# Spectral Forge / Material Forge (Room III) — Architecture & Contracts

## Overview

Spectral Forge / Material Forge (`js-019-xen-room-lab` + lazy `forge-engines`, `forge-hearing-ui`, `forge-stamps`, `forge-emilia`, `forge-fractalia`) is XenSonar's spectral paint, carrier/donor synthesis, Rich Transfer (Phrase & Stereo Spectral Implant), and Dual Donor A+B Assembly studio.

## Module Map & Ownership

| Layer / File | Zone | Primary Responsibility |
| --- | --- | --- |
| `src/ts/forge/forgeContracts.ts` | Cold / Warm | Branded units (`FrequencyHz`, `AudioSeconds`, `SampleIndex`, `SampleRateHz`, `DetuneAmount`, `GridRow`, `GridCol`, `DonorId`), logarithmic `20 Hz..20 kHz` pitch-axis conversion, and passage/grid/region/transfer validators (`__XenForgeContracts`). |
| `src/ts/forge/forge.d.ts` | Compile-time | Typed contracts for `ForgePassageDescriptor`, `ForgeDualDonorRegion`, and `ForgeLabRoomApi`. |
| `src/forge/analysis/05_carrier_pitch_space.js` | Warm / DSP | Bipolar detune compression/spread mapper (`[-1, 1]`) and inverse pitch lookup on the `20 Hz..20 kHz` canvas axis. |
| `src/forge/rich_transfer/00_passage_source.js` & `01_rich_transfer_dsp.js` | Cold / DSP | Canonical stereo passage resolver (max 30 s general, 25 ms..8 s Phrase), donor cache, and Rich Transfer DSP. |
| `src/forge/ui/02_donor_routing_and_hearing.js` | Warm | Donor routing store (`__createDonorRoutingF317`), donor catalog listeners, and audition header (`yHe`). |
| `src/forge/ui/02b_hearing_device_layers.js` | Warm | Hearing device layer inspector and interactive routing panel (`d$`). |
| `src/forge/ui/02c_hearing_workbench_dialog.js` | Warm | Gesture strip helpers (`SHe`–`LHe`) and `DHe` Hearing Workbench dialog. |
| `src/rooms/00_lab_chunk_imports.js` .. `02_lab_meter_and_parts.js` | Cold / Warm | Pre-IIFE chunk imports, Forge rack presentation, sub-labs, Forge Voices, meter analysis, and hoisted preview/takt pub-sub (`__xenPreviewCue`, `__xenTaktPreview`). |
| `src/rooms/lab.js`, `02b_lab_spectral_canvas_and_tools.js` & `02b2_lab_canvas_viewport_and_renderer.js` | Hot UI / Warm | Room IIFE entry, paint tools, stamp gallery, viewport projection, and main spectral canvas renderer (`r4e`). |
| `src/rooms/02c_lab_raw_audio_and_intake.js` | Warm / Cold | Microphone capture (`__ForgeMicrophoneIntake`), Audio-to-Carrier worker & controls, and material intake (`lGe`). |
| `src/rooms/02c2_lab_waveform_and_detail_preview.js` | Hot UI / Warm | Takt/Golden waveform renderers (`__xenDrawTaktPreview`, `wGe`), Native Morph & Offline EQ portals, `RGe`, and `CGe` Timbre Provenance. |
| `src/rooms/02d_lab_workspace_and_hearing.js`, `02d2_lab_hearing_and_donor_ui.js` & `02d3_lab_stamp_library_and_donor_selector.js` | Warm | Workspace layout, `__F341BaseHearing`, spectrogram mini-renderer, `__CustomStampLibrary`, `__ForgeRichTransfer`, `__DonorSelectorF315`, and `ZHe`/`tVe`. |
| `src/rooms/02e_lab_donor_v2_analysis.js` .. `05_lab_donor_workshop_dialog.js` | Warm | Carrier/Donor V2 analysis, Synthetic Forge room shell, Donor Workshop panels, Dual Donor workbench, `QGe` hearing wrapper, and frozen chunk exports. |

## Semantic Invariants

1. **Audible Grid Pitch Axis:** All canvas pitch rows map logarithmically between `20 Hz` and `20,000 Hz`. Never pass raw `GridRow` coordinates where `FrequencyHz` is expected (enforced at compile time via branded units).
2. **Passage Duration & Stereo Integrity:** General passages enforce `>= 16` samples and `<= 30 s`; Rich Transfer Phrase passages enforce `0.025 s..8 s` with equal-length `Float32Array` channels.
3. **Lexical Scope Boundary:** Pre-IIFE modules (`00_`..`02_`, `02_rich_transfer_ui.js`) must never reference identifiers declared inside `lab.js`'s IIFE (enforced by `tests/room_scope_integrity.test.cjs` and `npm run check:arch`).
4. **Type Verification:** Run `npm run typecheck:forge` (or `npm run typecheck:subsystems`) and `node --test tests/forge_ts_contracts.test.cjs`.
