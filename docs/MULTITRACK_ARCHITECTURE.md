# Multitrack Architecture & Semantic TypeScript Boundary

The Multitrack Arranger (Room V) spans a cold main-bundle service layer (`src/post-oct/033-xen-multitrack-shared.js`) and a deferred room chunk (`js-020b-xen-room-multitrack`). It arranges durable Material Library references on a free-meter beat timeline with non-destructive warp, track automation, shared Psy Lab / Spiral / Reverb sends, track EQ, lossless line-in recording, Wave Editor round-trip editing, and offline LUFS mixdown / ZIP stem export.

## 1. Layered Module Architecture

```
+-------------------------------------------------------------------------+
| Layer 1 · Semantic Contracts & Validators (TypeScript, strict)          |
|   src/ts/multitrack/multitrackContracts.ts -> __XenMultitrackContracts  |
|   src/ts/multitrack/multitrack.d.ts        -> compile-time registry     |
+-----------------------------------+-------------------------------------+
                                    |
                                    v
+-------------------------------------------------------------------------+
| Layer 2 · Cold Shared Main-Bundle Services                              |
|   src/post-oct/033-xen-multitrack-shared.js                             |
|   - __XenSendToWaveEditor   (hand-off audio file to Wave Editor)        |
|   - __XenMultitrackInbox    (IDB inbox + canonical tempo detection)     |
|   - __XenMultitrackRoundTrip (atomic clip -> Wave Editor -> clip edit)  |
|   - __xenViewportRail       (shared overview scrollbar/zoom math)       |
|   - __XenAudioCapture       (AudioWorklet stereo float PCM capture)     |
+-----------------------------------+-------------------------------------+
                                    |
                                    v
+-------------------------------------------------------------------------+
| Layer 3 · Deferred Room DSP, Mixdown & Persistence                      |
|   src/post-oct/032-xen-room-multitrack-dsp.js                           |
|   - Project/Track/Clip/FX/EQ/Auto sanitizers & IndexedDB archive        |
|   - Beat/tempo/tape/granular variant math & audio decode cache          |
|   - Web Audio Engine, Spiral/Psy/MasterStrip buses, offline LUFS mix    |
|   - ZIP stem writer, scoped CSS, ClipWave, ClipParts, Menu              |
+-----------------------------------+-------------------------------------+
                                    |
                                    v
+-------------------------------------------------------------------------+
| Layer 4 · Deferred Room UI Panels & Main Workspace                      |
|   src/post-oct/032b-xen-room-multitrack-ui-panels.js                    |
|   - Header, Inspector/Group Bar, Track FX Bar, List View subcomponents  |
|   src/post-oct/032-xen-room-multitrack.js                               |
|   - XenMultitrackRoom state, transport, timeline interaction & NodeFx   |
+-------------------------------------------------------------------------+
```

**Dependency direction:** Strictly top-down (`Contracts -> Shared Services -> Room DSP -> UI Panels -> Room Shell`). Other rooms (Live Room, Wave Editor, Spectral Forge, Melodic Loop, Psy Lab) talk to Multitrack exclusively through Layer 2 (`__XenMultitrackInbox`, `__XenMultitrackRoundTrip`, `__XenAudioCapture`) or the frozen `NodeFx` export.

## 2. Single-Owner State Matrix

| State / Resource | Canonical Owner | Consumers | Notes |
| --- | --- | --- | --- |
| Working project (`current`) & archive (`proj:*`) | IndexedDB `xensonar-multitrack-v1` / store `projects` | `032-xen-room-multitrack-dsp.js`, `033-xen-multitrack-shared.js` | Shared DB handle owned by `__XenMultitrackInbox.db()` |
| Incoming cross-room clips | IndexedDB `xensonar-multitrack-v1` / key `inbox` | `consumeRef` in `XenMultitrackRoom`, library delete guard (`usage()`) | Consumed atomically on room mount or inbox event |
| Audio material payloads | Material Library (`bs()`, `__registerDurableMaterial`) | Multitrack (read-only by `materialId`) | Audio blobs are never duplicated inside project records |
| Track EQ curves | Multitrack project (`track.eq`) | Shared `__XenEQ` panel (`arrangement:<trackId>`) | Project is canonical owner; flat EQ is omitted |
| Wave Editor Round-Trip session | `__XenMultitrackRoundTrip` (RAM-only state machine) | Multitrack clip menu, Wave Editor | Atomic IDB commit rejects concurrent clip/BPM edits |
| Psy Lab send patch & resonators | `project.master.psy` + `PsyLab.fxBus` | Multitrack live Engine & offline `mixdown()` | Live and offline mixdown build the identical send topology |

## 3. Semantic Unit Discipline

Multitrack mixes four distinct time domains — beat positions, beat durations, audio seconds, and sample indices — plus tempo, gain, and pan. `src/ts/multitrack/multitrackContracts.ts` isolates them at compile time:

- **`BeatPosition` & `BeatDuration`** — timeline positions, clip lengths, in-points, loop bounds, and fades (free meter: `beatsPerBar` is never assumed to be 4)
- **`AudioSeconds` & `Milliseconds`** — audio buffer durations, latency compensation, and reverb room length (`beatsToSeconds`, `secondsToBeats`)
- **`SampleIndex`, `SampleCount`, `SampleRateHz`** — PCM buffer slicing and offline render sizing (`secondsToSamples`, `samplesToSeconds`)
- **`TempoBpm` (`[20, 400]`)**, **`Decibels` (`[-144, 24]`)**, **`StereoPan` (`[-1, 1]`)**, **`Cents` (`[-2400, 2400]`)**

## 4. Verification Loop

```bash
npm run typecheck:multitrack
node --test tests/multitrack_ts_contracts.test.cjs tests/perf_and_stuck_state_hardening.test.cjs tests/test_pcm_capture_merged.cjs
node tools/build.cjs && node tools/build.cjs --check && npm run check:arch
```
