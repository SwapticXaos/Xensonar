# Melodic Loop (Room II / Canonical) — Architecture & Contracts

## Overview

Melodic Loop (`js-018-xen-room-canonical`) is XenSonar's microtonal step/timeline composer, pattern/variant sequencer, and multi-instrument direct-synthesis room. It never assumes 12-EDO globally: every pitch line resolves from `baseHz * ratio * 2^(offsetCents / 1200)`.

## Module Map & Ownership

| Layer / File | Zone | Primary Responsibility |
| --- | --- | --- |
| `src/ts/melodic/melodicContracts.ts` | Cold / Warm | Branded units (`FrequencyHz`, `PitchRatio`, `Cents`, `StepIndex`, `StepDuration`, `TempoBpm`, `AudioSeconds`), microtonal `resolveMicrotonalHz`, step/second conversion, and composer/note/track/restore validators (`__XenMelodicContracts`). |
| `src/ts/melodic/melodic.d.ts` | Compile-time | Typed contracts for `MelodicComposerSnapshot`, `MelodicRestorePlanApi`, and `MelodicRoomApi`. |
| `src/contracts/14_melodic_project_restore_plan.js` & `15_melodic_project_reservations.js` | Cold | Pure P3.5/P3.6 project restore planning and ID/name reservation codecs (no DOM/React/IDB side effects). |
| `src/rooms/00_canonical_chunk_imports.js` | Cold | Lazy imports pulled from `forge-hearing-ui` before the canonical room IIFE executes. |
| `src/rooms/01_canonical_instrument_managers.js` | Warm | Instrument/preset/material slot registries for canonical tracks. |
| `src/rooms/02_canonical_import_and_compose_dialogs.js` | Cold / Warm | Import variant resolver (`yje`, `Sje`, `qp`, `vje`), slot listing, and Compose dialog panels. |
| `src/rooms/canonical.js` | Warm | Main room IIFE entry, live panning, Note Clips (`__mlNoteClip`), transport controls, and library hydration. |
| `src/rooms/03_canonical_melodic_samples_and_export.js` & `03b_canonical_preview_audition_and_export.js` | Warm / Cold | Melodic sample slicing/warp/image import, preview audition lifecycle, and offline mixdown/WAV export. |
| `src/rooms/04_canonical_melodic_editors_and_panels.js` | Warm | Track, scale, expression, and clip parameter editors. |
| `src/rooms/04b_canonical_pitch_and_fragment_panels.js` | Warm | Microtonal pitch evaluator (`eF`), scale/fragment panels (`T7e`, `L7e`), color helpers, SFML handoff ack (`__xenSfmlAckP8`), and import drawers. |
| `src/rooms/05_canonical_melodic_composer_and_canvas.js` & `05b_canonical_melodic_canvas_and_editor.js` | Hot UI / Warm | Interactive microtonal piano-roll canvas renderer, lane editing, and audio-paint helpers. |
| `src/rooms/06_canonical_room_controller.js` | Warm | Timeline gesture controllers, scattered time-shift, `DUe`, and preview/selection adapters. |
| `src/rooms/06b_canonical_room_shell_and_transfers.js` | Warm / Cold | Wheel melodic handoff (`__xenApplyWheelMelodicHandoff`), room shell (`eKe`), Forge carrier transfer (`__f334CreateTransfer`), raw/rendered audio handoffs, and frozen chunk export. |

## Semantic Invariants

1. **Microtonal Pitch Purity:** Base frequency is clamped to `[30, 1200] Hz`. Pitch lines resolve via `baseHz * ratio * 2^(offsetCents / 1200)`; never mix raw `Cents` with `FrequencyHz` or `PitchRatio`.
2. **Step vs. Second Separation:** Composer note placement uses `StepIndex` / `StepDuration`; playback/export scheduling converts explicitly through `stepsToSeconds(steps, bpm, stepsPerBeat)`.
3. **Lexical Scope Boundary:** Pre-IIFE files (`00_`..`02_`) must never reference identifiers declared inside `canonical.js`'s IIFE (guarded by `tests/room_scope_integrity.test.cjs` and `npm run check:arch`).
4. **Type Verification:** Run `npm run typecheck:melodic` (or `npm run typecheck:subsystems`) and `node --test tests/melodic_ts_contracts.test.cjs`.
