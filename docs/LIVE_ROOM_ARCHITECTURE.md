# Live Room (Room I / Main Stage) — Architecture & Contracts

## Overview

The Live Room (Room I) is XenSonar's real-time performance stage uniting the microtonal playfield, shared beat/bar transport (`__XenLiveTempo`), Drum Rack & Dub Echo (DUB03), Bass, Drone, Root Follow Loop (RFL), Entrophon/Particles/Wave Starter, DJ Mixing Desk (`__XenDjStage` / `__XenMixingDesk`), Quick Rack, and V2 Session Store.

## Module Map & Ownership

| Layer / File | Zone | Primary Responsibility |
| --- | --- | --- |
| `src/ts/live/liveRoomContracts.ts` | Cold / Warm | Branded units (`TempoBpm`, `BeatPosition`, `SixteenthIndex`, `AudioSeconds`, `FrequencyHz`, `Cents`, `Decibels`, `StereoPan`), DUB03 delay ceiling (`3.9 s`), and tempo-segment / drum-event / deck / route / F52-EQ validators (`__XenLiveRoomContracts`). |
| `src/ts/live/liveRoom.d.ts` | Compile-time | Typed global contracts for `LiveTempoMapApi`, `LiveTempoSegment`, `LiveDeckState`, and `LiveDrumStepEvent`. |
| `src/rhythm/liveTempoMap.js` | Hot / Warm | Authoritative beat-to-audio-time mapping (`__XenLiveTempo`) with exponential tempo ramps shared by the drum scheduler, Root Follow, and Hold Worklets. |
| `src/audio/01_voice_and_rfl_ownership.js` | Hot / Warm | Active voice ownership, material voice mix/pitch/pan binding, LRF52 primary routing, particle traffic retirement, and `__xenIDBTransaction`. |
| `src/audio/01a_drum_eq_and_beat_library.js` | Warm / Cold | F52 360-point Drum EQ normalization, static filter/worker DSP, and Drum Beat & Config Library (`xensonar-drum-config-library`). |
| `src/audio/01b_material_library_and_rfl_bank.js` | Warm / Cold | Material library events/hydration, Starter Native runtime, pitch identity, and Root Follow Loop bank (`xensonar-root-follow-loop-bank-v1`). |
| `src/audio/01c_rfl_preview_and_parallel_runtime.js` | Hot / Warm | `__XenRFLPreviewEvents`, live RFL preview scheduling, and `__xenParallelMaterialRuntime`. |
| `src/rhythm/02_bass_and_rack.js` .. `02c_room_persistence_and_stage_shell.js` | Hot / Warm | Bass synth/clip player, Drum Echo (DUB03), Quiet Core Power, `__XenRoomErrorBoundary`, playfield handlers, and Main Stage shell. |
| `src/rhythm/03_live_drum_bodies.js` & `03b_drum_agents_and_canvas_ui.js` | Hot DSP / Hot UI | Live drum body synthesis + Refucktor Workbench FX paired with Drone/Refucktor sync (`k2e`), agent label sprite cache, and Drum Agent canvas UI. |
| `src/rhythm/04b_drum_step_probability_and_scheduler.js` & `04c_drum_scheduler_and_transport.js` | Hot / Warm | Drum step probability, pattern editors, and voice triggers paired with the live drum scheduler loop (`MIe`) and transport sync. |
| `src/ui/07_dj_mix_stage.js` & `07b_dj_mix_stage_deck_and_api.js` | Hot UI / Warm | Mixing Desk loop/bus progress rulers, `readBusPhase`, `NudgeDeck`/`LaneNudge` paired with the `Stage` deck UI and `__XenDjStage` / `__XenMixingDesk` registration. |
| `src/sessions/v2-session-store.js` | Cold | V2 session persistence, starter demos, and bass/EQ/instrument snapshots. |

## Semantic Invariants

1. **Shared Room-Bar Time Truth:** Tempo ramps operate in quarter-note beats with `40..240 BPM` ramp bounds and at most `64` segments. Never pass raw `SixteenthIndex` counts where `BeatPosition` or `AudioSeconds` is expected.
2. **DUB03 Delay Safety:** Drum Echo delay times are capped at `<= 3.9 s` via `clampDrumEchoDelaySec`, with `bar = __xenDrumEchoStep() * 16`.
3. **Speaker-Aligned Visual Playheads:** Live Room decks, Material Track, and RFL query `__XenVisualClock.smoothTime(ctx, rafMs, { audible: true })` so visuals stay locked to speaker output without jitter.
4. **Type Verification:** Run `npm run typecheck:live` (or `npm run typecheck:subsystems`) and `node --test tests/live_room_ts_contracts.test.cjs`.
