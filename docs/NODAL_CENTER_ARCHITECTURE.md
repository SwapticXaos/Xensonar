# Nodal Center & Myzel (Room III) — Architecture & Contracts

## Overview

Nodal Center (`js-020-xen-room-nodal`, `src/nodal/`, `src/myzel/`, and `src/ts/nodal/`) is XenSonar's coupled-modal synthesis instrument, Mycelium spatial modulation network, resident node constellation, and Scala `.scl` microtonal grid studio.

## Module Map & Ownership

| Layer / File | Zone | Primary Responsibility |
| --- | --- | --- |
| `src/ts/nodal/nodalContracts.ts` | Cold / Warm | Branded units (`FrequencyHz`, `Cents`, `PitchRatio`, `AudioSeconds`, `DspCostUnits`, `NodeId`), non-octave `periodWrapCents`, and admission/node/Scala-grid/plan validators (`__XenNodalContracts`). |
| `src/ts/nodal/nodalDeviceMatrix.ts`, `nodalModulationMatrix.ts`, `residentNodeTuning.ts` | Warm | Strict TypeScript interpreter device matrix (`TS-MOD-02`), Mycelium modulation matrix (`TS-MOD-01`), and resident node tuning/placement (`TS-MOD-03`). |
| `src/ts/nodal/nodal.d.ts` | Compile-time | Typed contracts for `NodalAdmissionGate`, `ScalaGridSpec`, and `__XenTs_nodal*` globals. |
| `src/nodal/01_instrument_model.js` & `02_synthesis_kernel.js` | Hot DSP / Warm | Modal instrument model and coupled-modal synthesis kernel. |
| `src/nodal/04_audio_runtime.js` | Hot DSP | AudioWorklet processor (`xensonar-nodal-instrument-v1`), native process hook, and hold clock helpers (`xenHoldClockCheck`, `xenHoldClockTime`, `xenHoldStepFrame`). |
| `src/nodal/04b_live_player_and_admission.js` | Warm | Main-side DSP headroom admission gate (`createNodalAdmissionGate`), workload estimator (`nodalPreparedWorkload`), and `createNodalLiveRuntime`. |
| `src/nodal/05_installation_bridge.js` .. `13_installation_ball_grid.js` | Warm | Installation/Melodic bridges, live transport, Sound Designer adapter, surface runtime, and installation ball grid. |
| `src/myzel/01_effect_mapping.js` | Warm | Mycelium effect mapping, G2 resonator routes, and live parameter modulation. |
| `src/myzel/01b_resonance_hud_and_loop_bridge.js` | Warm | Resonance HUD, tuning/rack storage helpers, and loop bridge. |
| `src/myzel/01c_scala_tuning_and_workbench.js` | Cold / Warm | Scala `.scl` parser/importer/exporter (`__xenScalaParse`, `__xenScalaImport`, `__xenScalaWrite`) and Period/Resonance Workbench dialog (`U6`). |
| `src/rooms/nodal.js` & `02_nodal_room_playfield_and_gate.js` | Hot UI / Warm | Room IIFE entry, `NodalModalMap`, `NodalAuditionSpectrum`, `NodalSoundDesigner`, `MyzelCosmosReadout`, `NodalRoomHeader`, playfield shell, `MyzelG2EffectEditor`, and Mycelium Gate. |

## Semantic Invariants

1. **Non-Octave Period Support:** Scala `.scl` grids and resident tunings support arbitrary periods (`50..4800` cents, including Bohlen-Pierce `3/1` tritaves). Always wrap via `periodWrapCents(cents, periodCents)`.
2. **Admission Gate Discipline:** Main-side `createNodalAdmissionGate` rejects invalid or over-budget requests (`activeVoices >= maxVoices` or `activeCost + cost > maxCost`) with `'dsp-budget'` before acquiring a global voice ticket.
3. **Zero Audio-Thread Allocations:** Worklet processing in `04_audio_runtime.js` stays isolated from `04b_live_player_and_admission.js` and `src/ts/nodal/*`.
4. **Type Verification:** Run `npm run typecheck:nodal` (or `npm run typecheck:subsystems`) and `node --test tests/nodal_ts_contracts.test.cjs`.
