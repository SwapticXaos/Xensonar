# XenPolar / Xensonar Variante Room Architecture

## Overview

The **XenPolar Room** (`js-020d-xen-room-xenpolar`) is a deferred studio room implementing an interactive microtonal resonance field with cursor-steered agent physics, click ripples, directed pulse waves, a Bohlen-Pierce / Just Intonation / EDO frequency grid, and an ambient drone + particle synthesis engine.

Like all other studio rooms in XenSonar, it is **cold by contract** while closed — its payload (`src/post-oct/035-xen-room-xenpolar.js`) is parsed and evaluated on first room entry only.

---

## Module & Contract Layout

| Layer | File | Responsibility |
| --- | --- | --- |
| Semantic TS Contracts | `src/ts/xenpolar/xenpolarContracts.ts` | Branded physical & canvas units (`FrequencyHz`, `Cents`, `PitchRatio`, `AudioSeconds`, `TempoBpm`, `NormalizedUnit`, `PolarStepIndex`, `PolarCanvasX`, `PolarCanvasY`, `PolarAgentId`), shared via `src/ts/core/units.ts`, plus pure geometry/quantization/falloff helpers and runtime boundary validators (`globalThis.__XenPolarContracts`). |
| Ambient Globals | `src/ts/xenpolar/xenpolar.d.ts` | Global bridge typing (`__XenPolarContracts`, `__xenVariante`, `__xenMultitrackBridge`). |
| Strict TS Project | `tsconfig.xenpolar.json` | Verified via `npm run typecheck:xenpolar` (`strict: true`, `noEmit: true`). |
| Room Runtime | `src/post-oct/035-xen-room-xenpolar.js` | Generated bundle from `tools/variante/` implementing resonance physics, microtonal grid rendering, and WebAudio drone/particle voices. |

---

## Semantic Unit Invariants

1. **Shared Physical Units (BDAR-D1):** `FrequencyHz`, `Cents`, `PitchRatio`, `AudioSeconds`, `TempoBpm`, and `NormalizedUnit` are imported directly from `src/ts/core/units.ts`, guaranteeing zero-cost compile-time interoperability with all other seven XenSonar rooms while rejecting raw-number or cross-unit swaps (`FrequencyHz` vs `PolarCanvasY` vs `Cents`).
2. **Visible Frequency Window:** The resonance playfield maps `[55 Hz, 1760 Hz]` onto vertical canvas coordinates `[0, 580]` (`XENPOLAR_WIDTH = 1100`, `XENPOLAR_HEIGHT = 580`).
3. **Non-Octave Support:** Supports Just Intonation (`ji`), equal divisions (`12edo`, `19edo`, `31edo`), and Bohlen-Pierce (`bp`, 13 steps per `3/1` tritave, 3 visible tritaves).
4. **Audio-Safety Bounds:** `validatePolarParams` enforces finite `tonicHz` in `[20, 4000]`, `quantizeBpm` in `[20, 360]`, `density` in `[8, 48]`, and `echoFeedback <= 0.98`.
