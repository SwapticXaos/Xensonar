# XG-FFT-ACCEL-01 — native FFT acceleration (isolated test branch)

Parent: `89f60b21d3223b3d7b895acdd4576bf106b7f93d`. This is a calculation-backend patch, not a change to any musical algorithm, UI, IPC, worker policy, or real-time scheduling. No FFTW dependency is introduced.

## Implementation and fallback

* Preserve float64 radix-2 DIT, original roots, inverse normalization, and scalar butterfly operations; use O(N) construction of the same bit-reversal permutation.
* Pack stage roots contiguously (additional memory < N doubles per SIMD plan; no new per-transform allocation or lock). SSE2 or AVX processes independent butterflies with explicit multiplication/addition, no FMA.
* Select once at plan construction: GCC/Clang x86-64 AVX with runtime CPU/OS detection, otherwise SSE2 on x86-64; other platforms use scalar. MSVC x64 uses SSE2, not AVX. No global instruction-set flags.
* The original scalar arithmetic is independently callable. Configure the native CMake build with `-DXG_FFT_FORCE_REFERENCE=ON` for emergency A/B/rollback without changing callers. Leave it OFF to test automatic selection.
* Existing DSP clients and their contracts are unchanged.

## Measurements — native offline calls

Linux x86-64, AMD EPYC 9V45, GCC 14.2.0, C++20, -O2 -fno-fast-math -ffp-contract=off. Microbench pinned to a single logical CPU; median of three runs of per-transform medians, independently reset input. AVX selected automatically. All durations in microseconds; ratios relative to original parent.

| FFT N | Parent | Auto | Speedup |
|---:|---:|---:|---:|
| 256 | 1.072 | 0.480 | 2.23x |
| 512 | 2.453 | 1.092 | 2.25x |
| 1024 | 5.478 | 2.183 | 2.51x |
| 2048 | 11.828 | 4.787 | 2.47x |
| 4096 | 29.163 | 13.650 | 2.14x |
| 8192 | 83.844 | 44.226 | 1.90x |
| 16384 | 267.778 | 154.059 | 1.74x |
| 32768 | 656.404 | 379.133 | 1.73x |
| 65536 | 1521.730 | 833.098 | 1.83x |
| 131072 | 2983.141 | 1845.991 | 1.62x |

Full native operation durations (median of 5 measurements per variant, ms). Identical synthetic input, 2.4 s stereo or 1 s mono for HiRes timbre.

| Operation | 1 worker parent | 1 worker candidate | 4 workers parent | 4 workers candidate |
|---|---:|---:|---:|---:|
| Stretch | 262.16 | 191.13 | 154.12 | 112.69 |
| Morph | 263.39 | 228.88 | 119.87 | 90.89 |
| Extract | 64.11 | 41.39 | 42.20 | 29.08 |
| Spectrogram | 47.27 | 30.32 | 23.17 | 13.70 |
| Timbre | 815.36 | 758.84 | 275.94 | 255.96 |

All 10 case/worker parent/candidate binary outputs have identical SHA-256, including PCM and emitted metadata/analysis data. This is measured parity on these fixtures, not a universal proof. Parent profiling (instrumented, one worker) estimated FFT share ~51% stretch, 28% morph, 63% extract, 67% spectrogram, 14% timbre. The smaller timbre gain is expected; FFT is not its dominant remaining cost. The prior FFTW comparison is motivation, not an assertion of FFTW-level speed.

## Verification

* Existing offline_kernels and offline_budget_and_protocols suites passed for parent and candidate (168126 checks in the latter per version).
* New fft_accel_contracts covers reference/native SIMD/auto bit parity for powers of two 2–131072; invalid sizes, unaligned buffers/sentinels, concurrency, copy/move, round trip, impulse/DC. Auto and forced reference passed on this Linux host.
* Focused ASan/UBSan run passed with leak detection disabled. LeakSanitizer cannot run under the environment's ptrace restrictions; no leak check claimed.
* These are direct GNU C++ builds of the relevant native translation units. Full desktop build, CTest orchestration, MSVC/macOS/ARM, actual audio device and UI responsiveness not yet verified. Timings are machine-specific; individual runs can overlap, especially with concurrent workers. Do not equate offline speedup to real-time callback latency.

## Reproduce

From the repository root, with the parent and test branch checked out in separate local directories, Python 3, GNU C++ and Linux taskset:

```sh
python3 tools/native-fft-accel/run.py --base /path/to/parent --candidate . --out /tmp/fft-ab-new
python3 tools/native-fft-accel/profile_baseline.py --base /path/to/parent --out /tmp/fft-profile.csv
```

The runner compiles both implementations, measures identical inputs, checks output hashes and retains differing outputs on failure. Use a new output directory. The profile script instruments a temporary copy only. Raw measurements are retained in `evidence/`; `fft_times.csv` combines the three microbench rounds. New test is also registered in native CTest. Merge consideration requires actual desktop build and a short interactive regression run; do not merge on the basis of microbenchmarks alone.
