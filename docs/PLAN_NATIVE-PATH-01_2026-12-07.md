# NATIVE-PATH-01 — Xensonar: what moving to C++ / WASM / VST would bring

As of 7 Dec 2026. Measured on the cloud container: Xeon 2.3 GHz, 4 cores. The proof of concept is in `tools/wasm-poc/`; `build.sh` reproduces every number.

## Short answer

1. **Raw compute in the browser is no reason to leave it.** The same C++ code runs as WebAssembly at about 85 % of native speed. Measured FFT at N=2048:

   | Implementation | Time | Relative |
   |---|---|---|
   | JS (current `__XenFFT`) | 26.0 µs | 1× |
   | C++ → WASM (incl. copying in and out) | 12.5 µs | **2.1×** |
   | C++ native, `-O3 -march=native` | 9.9 µs | 2.6× |

   Whatever C++ wins in DSP is ~80 % reachable *inside* Xensonar through WASM. The UI, the rooms and the whole feature set stay as they are.
2. **Only native brings three things:**
   - **(a) low output latency:** ASIO / CoreAudio / JACK at 2–5 ms, against the typical ~10–40 ms of Web Audio, depending on OS and browser;
   - **(b) hosting third-party VST3 / AU / CLAP plugins;**
   - **(c) Xensonar or parts of it as a plugin inside a DAW.**

   These are real gains, especially (a) for live rhythm playing. They need a native shell, not a rewrite.
3. **So the plan is hybrid:**
   - DSP cores are written once in C++.
   - They run as WASM in the browser app and natively in a JUCE shell or plugin.
   - The web UI stays, and inside the native shell it runs in a WebView.
   - Nothing is removed: every JS path stays as the reference and fallback until A/B tests prove the C++ path the same.

## Measurements

### FFT (`tools/wasm-poc/fft.cpp`)

- Stockham radix-2 with SIMD128, freestanding: no libc, no Emscripten. The module is **1.8 KB**.
- Accuracy against the JS FFT: relative error ≤ 1.5·10⁻⁷, i.e. Float32 precision.

| N | JS | WASM incl. copy | native |
|---|---|---|---|
| 512 | 5–9 µs | 2.9 µs | 2.4 µs |
| 2048 | 26 µs | 12.5 µs | 9.9 µs |
| 8192 | 132 µs | 60 µs | 57 µs |

This is a simple algorithm; a split-radix or real-to-complex FFT would gain another 1.5–2×. Copying in and out of WASM memory costs only ~5 %.

### Spectral Paint / Morph core (`tools/wasm-poc/spaint_bench.cjs`)

A 10 s stereo pitch shift (dy = 0.08) takes **1.16–1.22 s** to render in JS. CPU profile:

| Function | Share |
|---|---|
| `warpLayer` + `magAt` / `realPeak` / `argAt` / `advance` | ≈ 35 % |
| FFT | ≈ 22 % |
| `render` loop body | 17 % |
| `analyze` | 7 % |
| `bassCorrected` | 4 % |
| GC | 3.5 % |

Estimate:
- WASM FFT alone: −11 % render time.
- Whole core in C++/WASM: **≈ 2–3× faster** (≈ 0.4–0.6 s for 10 s).
- Plus threads, which need cross-origin isolation (SharedArrayBuffer) for frame blocks: another 2–3× on 4 cores.

That is also the most realistic lever against the **20 s window limit** in the Spectral Editor.

## Engine inventory: benefit and effort

Effort is rough, in working days, for a port that sounds the same, with A/B tests.

| Engine | Where | Live / Offline | Benefit from C++ | Effort | Priority |
|---|---|---|---|---|---|
| `__XenFFT` (shared FFT, ~20 users) | `src/audio/00_dsp_primitives.js` | both | 2× for every spectral room; a drop-in seam already exists | 1–2 | **1** |
| Spectral Paint / Morph core | `015d-xen-wave-spaint-core-w01.js` (131 KB) | offline / worker | 2–3×, more with threads; longer windows | 8–12 | **2** |
| XS-Stretch | `015c-xen-stretch-w01.js` | offline | 2–3× | 3–5 | 3 |
| One-Shot / Material PCM renderer (sinc80 granular) | `03_quick_menu__before_eq-core.js` (worker) | offline | 3–4× (sinc loop is ideal for SIMD); Fills ready sooner | 2–3 | 3 |
| Wave DSP / Repair | `015c-xen-wave-dsp-w01.js`, `015c-xen-wave-repair-w01.js` | offline | 2× | 5–8 | 4 |
| Material Phase / Lane Shift worklets | `03_quick_menu__before_eq-core.js` | **live** | more headroom against dropouts; latency stays | 4–6 | 4 (needed for the native shell) |
| EQ worklet | `src/quickrack/equalizer/eq-worklet.js` | live | small (already lean) | 2 | 5 |
| Drum / Bass voices, Nodal Hold, Myzel-G, PsyLab, Wave worklet | `src/audio/*`, `src/nodal/*`, `034-xen-room-psylab.js` | live | headroom; mandatory for a native shell | 15–30 in total | later |
| Entrophon (C11) | `src/audio/entrophon/*` | live | **already WASM**, but only as a binary with no source (patched via `tools/wasm/c11_krate_patch.py`) | for native: rebuild or decompile | risk |
| Forge (Cecilia, Fractalia, Emilia) | `src/forge/*` | offline | 2× | 10+ | later |

**Rule for every port:** the new path must be the same as the old JS path:
- bit-identical where possible, otherwise below an audible threshold, checked with the same e2e and node tests as now;
- the JS path stays as the fallback and the reference.

**Precision trap:** some FFT users pass `Float64Array` (e.g. `fftMag`). A Float32 WASM FFT may only replace calls with `Float32Array`. For Float64 users a separate f64 variant is needed; otherwise the sound shifts subtly.

## What a native shell (JUCE 8) needs in addition

- **Audio host:** ASIO / CoreAudio / JACK, with the buffer size chosen by the user. This is where the latency gain comes from.
- **UI:** the existing HTML/React interface in a WebView (JUCE 8 `WebBrowserComponent` with native function binding). The UI is not rebuilt.
- **Live engines natively:** every live worklet needs its C++ counterpart in the native audio graph. This is the biggest item (see the table). Which is why the live engines come last, and step by step.
- **VST / CLAP hosting:** JUCE `AudioPluginFormatManager`. Plugin slots appear as a new insert type in the existing Quick Rack, without replacing what is there.
- **As a plugin:** the first sensible plugin is a **narrow instrument**, e.g. One-Shot Rack + Drums, because it needs few live engines and gains the most from low latency.

## Roadmap

1. **Phase 1 — WASM in the browser** (no change for the user except speed).
   - Wire the C++ FFT as an optional path into `__XenFFT`: Float32 callers only, with a switch and an A/B test.
   - Then the One-Shot renderer, XS-Stretch, and the Spectral Paint core with worker threads.
   - Build: `clang --target=wasm32`, freestanding, no Emscripten dependency. The module is embedded into the build like the existing worklets.
2. **Phase 2 — shared C++ library.** The same sources are built natively; native tests check them against the JS reference.
3. **Phase 3 — native shell (desktop app).** JUCE + WebView UI, with the live engines ported one by one. Until a room is ported, it is not offered in the native shell; in the browser everything keeps running.
4. **Phase 4 — plugins.** One-Shot / Drum instrument as VST3 / CLAP; hosting third-party plugins in the Quick Rack.

## Honest assessment of "built better in a few hours"

- In a few hours, a framework plus ready-made plugins gets you a solid **plugin chain**. The professional DSP in it was written by others.
- Xensonar is about 10.5 MB of its own source in 322 files, including 16 audio-worklet processors and its own spectral, morph, stretch and synthesis engines. No few-hour project replaces that.
- What is right about the remark: for **latency and plugin integration**, a native shell is better than the browser. That is exactly what phases 3 and 4 address, without giving up the existing instrument.
