# NATIVE-GRAPH-01 — all live sound engines native in the desktop app

As of 8 Dec 2026. Request (owner): "Mach einfach alle nacheinander in der besten Reihenfolge und dann teste ich, wenn
dann alle gemacht sind." Free hand on the technical route. The read-only branch `reference/ts-400.2` is to be used.

## Measured starting point (Linux, PulseAudio, onset at the sound server, median)

| path | ms |
|---|---|
| Chromium, note started in JS | 40 |
| shell 0.1.3, web view with `xensonarsink` 15 / 10 ms | 42 / 38 |
| shell, **native** JUCE callback → ALSA/Pulse, buffer 512 / 256 / 128 frames | 47 / 22 / **12** |

So: (1) the native output only wins with a small device buffer (the 0.1.x default of 512 frames is slower than the
browser); (2) a note only gets the ~12 ms when the sound is *computed* natively. The web view's audio stack cannot go
below ~38 ms.

## Route: one native Web Audio engine instead of porting engine by engine

XenSonar's engines are written against the Web Audio API: ~424 gain, 143 biquad, 77 oscillator, 56 buffer-source,
37 waveshaper nodes, ~950 automation calls, 13 worklet modules (one with WebAssembly: Entrophon), MediaRecorder on
stream destinations, analysers for the displays, ~60 places that create contexts. Rooms mix plain nodes and worklets.

Porting each engine to C++ would duplicate ~100k lines and every later sound fix would have to be made twice. Instead:

1. **`native/graph/` — a native implementation of the Web Audio rendering model** (render quantum 128, pull graph,
   channel up/down-mix rules, AudioParam timeline with all automation methods, a-rate/k-rate, param inputs, cycles
   through delays) and of every node type XenSonar uses. Algorithms follow Chromium's Blink implementation (BSD) so the
   sound matches the browser: band-limited PeriodicWave tables, biquad coefficient formulas, delay interpolation,
   waveshaper up/down-samplers, the dynamics-compressor kernel, equal-power stereo panner, convolver normalisation,
   analyser smoothing and dB/byte scaling. No allocation and no locks on the audio thread.
2. **A JS stand-in for `AudioContext`** (`native/desktop/Resources/native_audio_shim.js`), active only in the shell and
   only when the user switched it on: `new AudioContext()` returns an object with the same API; node creation, connect,
   start/stop and automation become commands, batched per microtask and sent to the shell. XenSonar's own code stays
   the single source of every engine: nothing in `src/` changes for this.
   - `currentTime` is extrapolated from clock stamps the shell sends; `AudioParam.value` is evaluated from a JS mirror
     of the same timeline (as the browser does, without connected inputs).
   - `AudioBuffer` stays a real browser object; its samples go to the shell once per buffer (binary POST to the local
     server), before the first start that needs them.
   - `decodeAudioData` and every `OfflineAudioContext` stay in the web view (offline rendering is not latency-bound).
   - Analysers: the shell sends their data at display rate; the getters read the latest snapshot.
   - `ended` events, worklet port messages and analyser data come back as events.
3. **AudioWorklets run natively in JavaScriptCore** (on Linux the JSC that WebKitGTK already brings, with JIT and
   WebAssembly; on macOS the system framework). The worklet's own module source is evaluated in an
   AudioWorkletGlobalScope (`registerProcessor`, `sampleRate`, `currentTime`, `currentFrame`, `port`); `process()` is
   called from the audio thread with zero-copy typed arrays over the native buffers. Measured: 100 000 quanta of a
   128-sample sine loop in 106 ms (~1 µs per quantum).
4. **Streams:** `MediaStreamDestination` (recording via MediaRecorder) gets the native PCM back into a hidden page
   context; `MediaStreamSource` (microphone) sends page PCM into the native graph (the existing bridge).
5. **Output:** the native contexts are sources in the shell's JUCE graph, i.e. they pass the rack's master inserts.
   Device buffer default goes down (128 / 256 frames, chosen by underrun telemetry), the user can change it.

## Order

1. Core + nodes + offline renderer (`xg_render`, command log → PCM).
2. A/B harness: the same scenario rendered by Chromium's `OfflineAudioContext` and by `xg_render` (commands recorded
   through the shim in record mode). Gate per node type: difference below −90 dBFS (bit-identical not expected:
   operation order, float rounding).
3. Live: shim ⇄ shell transport, clock, buffer upload, ended events, analysers; switch in *Native ▾*
   ("Sound engine: web view / native"), off until the A/B gates pass, then on by default in the shell.
4. Worklets in JSC (Linux, macOS). Windows: WebView2 has no reachable JS engine for the audio thread; Windows keeps the
   web view engine until a JS engine is bundled (QuickJS or V8) — decided later.
5. Media streams, MediaRecorder, microphone.
6. Every room played through in the shell with the switch on and off (A/B by ear by the owner, last step).

## Rules

- Nothing is removed: the web view engine stays, the switch chooses; the browser version is untouched.
- Every port is checked against Chromium output with the A/B harness before it is used live.
- Sources taken from Chromium are named in `THIRD_PARTY_NOTICES.md` with their licence.

## Status (8 Dec 2026)

Steps 1–5 are done; step 6 (playing every room by ear) is with the owner.

- **Graph:** every node type XenSonar uses, with Blink's pull/silence model (`renderOnce`, connection reference
  counts, tail nodes, outputs disabled when silent; merger and convolver start disabled as in Blink).
- **A/B:** `tools/native-ab/run_ab.js` renders 31 scenes in Chromium's `OfflineAudioContext` and in `xg_render`. All
  are below −90 dBFS; the worklet scenes are bit-identical. `analyser_check.js` checks the analyser getters. Both run
  in CI on Linux.
- **Worklets:** JavaScriptCore on Linux (javascriptcoregtk-4.1) and macOS (system framework), one global scope per
  context, Blink's AudioWorkletHandler rules (`process()` returning false or throwing ends the node, parameter arrays
  of length 1 when constant, dynamic output channels). WebAssembly is compiled synchronously in the scope.
- **Streams:** `MediaStreamDestination` (MediaRecorder) and `MediaStreamSource` (microphone) go through a hidden real
  page context.
- **Measured** (same setup as the table above, Linux, ALSA → PulseAudio, device buffer 256 frames, median of 10
  notes started in JS): web view **42 ms**, native engine **28 ms**. PulseAudio itself reports 23 ms of that, so with
  JACK, CoreAudio or a small Pulse buffer the native path is the device buffer plus ~5 ms.

### Switching

*Native ▾* → "Sound engine (in testing)": **Web view** / **Native**. The choice is stored
(`localStorage xensonar.desktop.native-engine.v1`) and the page reloads. On Windows the entry only shows a note (no
JS engine for worklets yet). `XEN_DESKTOP_NATIVE_ENGINE=1` forces it on for tests. It stays off by default until the
owner has played the rooms.

### Tests

- `native/desktop/tests/selftest_native.js`: clock, tone level, analyser, `ended`, worklet port round trip
  (umlauts, Float32Array), media-stream round trip.
- `native/desktop/tests/selftest_rooms_native.js`: switches through the five rooms, Power on, plays keys, reports
  page errors, console errors, refused features and the level per native context.
- Both run headless on Linux in CI (Xvfb + `jackd -d dummy`).

### Known limits

- Microphone recordings with the native engine carry the bridge latency of the capture path (page → shell, about one
  2048-frame chunk) on top of the device latency.
- Worklet port messages are JSON with tagged binary data, not the full structured clone: typed arrays, ArrayBuffers,
  NaN/Infinity and `undefined` survive; Maps, Sets, Dates and cyclic objects do not.
- A few allocations remain on the audio thread (new node ids in a hash map, event vectors) when the page creates
  nodes; steady-state rendering does not allocate.
- macOS: if the app is later signed with the hardened runtime, JavaScriptCore's JIT needs the
  `com.apple.security.cs.allow-jit` entitlement.
