# XG-DSP-INTEGRATION-01 — six-patch Desktop test candidate

**Test branch only.** No Main merge, release, quality-policy change or new UI. Common parent `89f60b21d3223b3d7b895acdd4576bf106b7f93d`. All six independent patch commits are preserved as merge parents:

| Patch | Source commit |
|---|---|
| FFT acceleration | `282fe4b851ff1a8a09d3832a5c767f40c56d6cc0` |
| Harmonic batching | `ec3e5aa76363de30c80627a83a38620be8655485` |
| Pitch autocorrelation batching | `ae667f6ea636028e265eca8b57a014b03dc8b8d6` |
| Bounded FFT plan reuse | `81ce354cfc8b0089694bb8ccfbc009caa8c351df` |
| Deterministic parallel formants | `0647e2a0d8fa2d5293b1c6498e514b364b4d78d9` |
| Kaiser-sinc acceleration | `0663e45bf1c9c2b974c194945284549570aad7b7` |

The GitHub source blobs were verified and three-way merged against the pinned common parent. The three resulting production files are byte-identical to the previously tested local six-patch candidate. FFT CMake/test changes and *all* original benchmark/evidence files are retained; identical overlapping benchmark files are included once. No new DSP implementation beyond these six patches.

## Fresh native integration check

Linux x86-64 AMD EPYC 9V45, GCC 14.2.0, C++20, -O2 -fno-fast-math -ffp-contract=off, pthread. Fresh objects from the merged sources and pinned Main. One warmup and three measured calls per operation/worker group using the existing native FFT A/B harness. Median direct native wall time, milliseconds:

| DSP | Main / 1 | Integration / 1 | Main / 4 | Integration / 4 |
|---|---:|---:|---:|---:|
| Time stretch | 258.81 | 172.62 | 169.09 | 81.91 |
| Morph | 273.23 | 237.40 | 102.58 | 88.31 |
| Extract | 63.98 | 44.36 | 42.41 | 28.44 |
| Spectrogram | 50.16 | 29.06 | 13.09 | 14.43 |
| Timbre | 853.47 | 442.87 | 284.74 | 148.95 |

All ten case/worker pairs have identical full binary output SHA-256, including relevant PCM, onset or analysis metadata. The four-worker spectrogram initial median was slower; a separate alternating five-round/five-repetition check measured Main 14.088 ms vs integration 13.966 ms (ranges 13.025–24.720 and 7.860–15.163 ms respectively). No reliable four-worker spectrogram speedup or regression claimed; both measurement sets are retained.

* Existing offline_kernels and offline_budget_and_protocols pass (168126 checks in latter).
* FFT contracts pass with auto AVX and forced reference.
* All five previously tested individual algorithm paths and their evidence are retained in the respective tool directories.
* These are synthetic native measurements, not real-time device or UI latency; full platform builds and actual user audio verification are still pending.

Reproducible A/B runner: `python3 tools/native-fft-accel/run.py --base /path/to/parent --candidate . --out /tmp/xg-integration-ab`. For the full series' specialized independent and combined benchmarks, see the original tools/native-* README files and raw evidence. The fresh integration check used three repeats of the same e2e_bench.cpp cases; the original runner uses five. See evidence/ for actual measured data and the exact merged source hashes.

## Desktop acceptance

The existing desktop workflow should build Linux/Windows/macOS and run the project's headless self-tests on this branch. Download the **integration branch** Linux artifact from its workflow, not the current Main release or a single-patch artifact. Check in the same machine/audio configuration:

- Spectral Forge: extract timbre from tonal, noisy and mixed donors at standard/high resolution; evaluate successful results, responsiveness and existing import/transfer paths.
- Edit Audio: time stretching and pitch shifting with formant preservation on/off, including stereo samples, transients, short clips and higher shifts; compare existing preview/output behavior.
- Spectrogram/morph/extract operations and live playback while offline render is active. Verify cancellation and that playback remains responsive.
- Session saving/reopening as a smoke check. No schema or UI changes were made.

Use a separate test copy or test profile if working on important local projects. Report branch/build ID, platform, audio device/buffer, operation and any regression. Only after a successful Desktop build and practical user acceptance should consolidation into Main be considered. Do not treat this branch as a released production version.
