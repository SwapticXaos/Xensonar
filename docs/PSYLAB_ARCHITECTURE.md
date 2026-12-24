# Psy Lab Architecture & Semantic TypeScript Boundary

The Psy Lab (`js-020c-xen-room-psylab`, Room IV) is a deferred offline room housing a 56-parameter microtonal AudioWorklet synthesizer (`xen-psylab-v1`), a headless Live Room host (`LiveHost`), an offline bounce/FX renderer (`fxRender`, `fxBus`), and the interactive Mandala + Playfield UI (`XenPsyLabRoom`).

## 1. Layered Module Architecture

```
+-------------------------------------------------------------------------+
| Layer 1 · Semantic Contracts & Validators (TypeScript, strict)          |
|   src/ts/psylab/psylabContracts.ts -> globalThis.__XenPsyLabContracts   |
|   src/ts/psylab/psylab.d.ts        -> compile-time global registry      |
+-----------------------------------+-------------------------------------+
                                    |
                                    v
+-------------------------------------------------------------------------+
| Layer 2 · Pure DSP Engine, Presets & Headless Host                      |
|   src/post-oct/034-xen-room-psylab.js                                   |
|   - PARAMS (56), RANGES, GROUPS, toUnit/fromUnit, sanitizeParams        |
|   - psyLabWorkletModule (zero-allocation AudioWorkletProcessor)         |
|   - PsyEngine, bounce(), fxRender(), fxBus()                            |
|   - FACTORY (14 patches), sanitizePatch(), loadStore()/saveStore()      |
|   - LiveHost (per-lane headless voice host for Live Room / Particles)   |
|   - Metronome (player-only click generator)                             |
+-----------------------------------+-------------------------------------+
                                    |
                                    v
+-------------------------------------------------------------------------+
| Layer 3 · Interactive Room UI, Mandala Visualizer & Chunk Export        |
|   src/post-oct/034b-xen-room-psylab-ui.js                               |
|   - Scoped CSS & useStyle(), PsySlider                                  |
|   - paintMandala() / watchMandala() canvas animation                    |
|   - Playfield geometry (padGeometry, padLocal, padTarget)               |
|   - XenPsyLabRoom React component & frozen module export                |
+-------------------------------------------------------------------------+
```

**Dependency direction:** Strictly top-down (`Contracts -> DSP/Host -> Room UI`). `034-xen-room-psylab.js` never touches React or DOM rendering so `LiveHost`, `PsyEngine`, `fxRender`, and `fxBus` can run completely headless when invoked from the Live Room or Multitrack.

## 2. Single-Owner State Matrix

| State / Resource | Canonical Owner | Consumers | Notes |
| --- | --- | --- | --- |
| Working patch, user patches & room prefs | `localStorage['xensonar.psylab.instruments.v1']` (`loadStore`/`saveStore`) | `XenPsyLabRoom`, `LiveHost`, `fxPatches` | Format `xensonar.psylab` v1; never read on hot note-on path |
| Microtonal pitch grid & resonators | Live Room (`__NodalBallGrid`) | `liveGridParams()`, `gridNotes()`, `gridResonators()` | Zero duplicated tuning state inside Psy Lab |
| Live AudioWorklet synthesis voices | `PsyEngine` (`xen-psylab-v1` on Live `AudioContext`) | `XenPsyLabRoom`, `LiveHost` | Routed into Live master input `"main"` via `__xenMultitrackBridge` |
| Live Room voice IDs & gate-chop timers | `LiveHost` (`engines`, `active`, `chopTimers`) | Live Room keyboard, Wave Starter, Particles | Maps string `lane:keyId` to numeric worklet voice IDs; particle cap = 6 |
| Player-only metronome | `Metronome` | `XenPsyLabRoom` | Routed directly to safe speaker destination (never recorded/bounced) |
| Offline bounced audio | `__XenMultitrackInbox` -> durable Material Store | `bounce()` in `034-xen-room-psylab.js` | Lossless Float32 WAV hand-off |

## 3. Semantic Unit Discipline

All time, pitch, and control boundaries use branded TypeScript types in `src/ts/psylab/psylabContracts.ts`:

- **`FrequencyHz`** — positive pitch / cutoff / resonator frequencies (`> 0 Hz`)
- **`Cents`** — microtonal detune / pitch offset (`centsToRatio` / `ratioToCents`)
- **`AudioSeconds` vs `Milliseconds`** — prevents mixing envelope/bounce seconds with gate-chop/timer milliseconds (`msToSeconds`, `secondsToMs`, `clampGateDurationMs`)
- **`NormalizedUnit` (`[0, 1]`) vs `BipolarUnit` (`[-1, 1]`) vs `MidiVelocity` (`[0, 1]`)** — explicit domain bounds
- **`TempoBpm` (`[20, 400]`)**, **`SampleRateHz` (`[8000, 384000]`)**, **`PsyParamIndex` (`0..55`)**, **`PsyPatchId`**

## 4. Verification Loop

```bash
npm run typecheck:psylab
node --test tests/psylab_ts_contracts.test.cjs tests/room5_psylab_engine.cjs tests/psylab_voice_release.test.cjs tests/room5_live_catalog.cjs
node tools/build.cjs && node tools/build.cjs --check && npm run check:arch
```
