# XG-FORMANT-PARALLEL-01 — deterministic parallel formant preservation

Parent: `89f60b21d3223b3d7b895acdd4576bf106b7f93d`. An independent test branch, not stacked on the FFT or timbre patches. The only production delta is inside `native/graph/xg_stretch.cpp::preserveFormants`.

## Discovery

The current native stretch already parallelizes the four phase-vocoder bands, but the formant correction is entirely serial. An instrumented 2.4 s stereo synthetic mixture, 48 kHz, time 1.5x, pitch 1.25x and four worker slots on the same host gave the following approximate stage wall times (stage scope timer measurements averaged across warmup and one measured call; not an additive UI timing report):

| Pipeline stage | Original FFT ms | Accelerated FFT ms |
|---|---:|---:|
| Onset detection | 7.14 | 5.88 |
| Band splitting | 35.02 | 19.83 |
| Four-band phase vocoder | 52.51 | 49.01 |
| Sinc table + resampling | 25.74 | 25.99 |
| Formant preservation | 27.03 | 19.81 |
| of which FFT transforms (included) | 14.17 | 6.22 |
| of which envelope processing (included) | 3.86 | 4.15 |
| Entire measured run | 146.83 | 123.20 |

This suggests complementary parallelism rather than changing the envelope, logarithmic bands, gain, resolution or energy normalization. The next unaddressed serial stage is sinc table preparation/resampling.

## Deterministic work partition

* The immutable FFT plan, windows and lookup tables are shared read-only within a job. Each chunk has its own original FFT/analysis/envelope scratch.
* Partition **output samples**, not floating-point partial sums. Frame f covers [f*H-N,f*H), with H=N/4. Process only frames that overlap the output chunk; each chunk adds only to its own nonoverlapping sample interval, in original ascending frame order. Adjacent chunks recompute three boundary frames rather than summing pre-accumulated chunks or taking locks. All samples receive the original ordered operations.
* Reuse the process-wide OfflinePool at Export priority; no new pool, threads, slot increase, unbounded queued frame buffers, atomic PCM additions or full-length extra accumulators. Chunks contain 16–64 hops, target approximately two chunks per worker, enabling existing Preview/Export policy between chunks.
* One worker or fewer than 32 output hops uses the original serial arithmetic under one pool slot. `-DXG_FORMANT_FORCE_SERIAL` restores this path for all jobs. The existing per-frame cancellation check and after-join check remain; no partial buffer returned on monotonic cancellation.
* Maximum extra scratch for an active additional chunk at N=2048: about 91 KiB; N=16384 (384 kHz) about 651 KiB. At most the existing worker cap can execute chunks concurrently. The existing global output vectors are not duplicated. Each boundary incurs three duplicate FFT-frame calculations; small jobs intentionally stay serial. Allocation metadata and simultaneous jobs may affect actual memory.

## Direct stage measurements

Linux AMD EPYC 9V45 x86-64, GCC 14.2.0, -O2 -fno-fast-math -ffp-contract=off, median of three measured direct native stage calls, one warmup. Synthetic 3.6 s stereo 48 kHz shifted input and 2.4 s original; figures ms.

| Workers | Main serial stage | Formant patch | Accelerated FFT alone | Both patches |
|---:|---:|---:|---:|---:|
| 1 | 27.98 | 24.36 | 15.78 | 16.14 |
| 2 | 25.20 | 21.96 | 16.42 | 13.87 |
| 4 | 25.00 | 12.34 | 15.58 | 8.05 |
| 8 | 25.88 | 7.30 | 16.50 | 4.86 |

The new partition improves the FFT-accelerated stage by ~48% at four worker slots and ~71% at eight. One worker follows unchanged serial math; no systematic speedup claimed there. At 96 kHz mono with four slots the FFT-only stage 27.58 ms became 15.86 ms (42% less time).

## Full pipeline measurements

Same build, four worker slots, medians of three calls, milliseconds. Compare the third and fourth columns for incremental benefit when the FFT patch is eventually present:

| Fixture and options | Main | Formant patch | FFT only | Both |
|---|---:|---:|---:|---:|
| Mixed stereo 48k, 2.4s, time 1.5, pitch 1.25 | 149.50 | 132.23 | 115.49 | 109.55 |
| Voice-like mono 48k, 2.4s, time 1, pitch 1.5 | 107.90 | 83.23 | 76.22 | 69.79 |
| Impulses stereo 48k, time .75, pitch .8 | 85.21 | 83.36 | 50.24 | 45.37 |
| Noise stereo 48k, time 2, pitch .8 | 176.57 | 131.16 | 119.78 | 120.33 |
| Voice-like stereo 44.1k, time 1.3, pitch 1.4 | 109.70 | 108.63 | 82.62 | 68.24 |
| Voice-like mono 96k, time 1.25, pitch .85 | 103.08 | 92.55 | 75.24 | 57.35 |
| Impulses stereo 48k, time 1.5, pitch 1.25 | 146.35 | 132.66 | 107.04 | 101.04 |

The formant-off control still produces identical bytes and does not execute this code; its timing varies, showing multicore/host variability. Short/silent jobs and one-worker timings also do not establish reliable gains. Combined pipeline gains are fixture-dependent; the isolated stage measurements provide the clearer effect. Do not equate stage acceleration to full pipeline, UI or real-time audio callback acceleration.

## Verification

* 12 pipeline fixtures x three candidate variants = 36 comparisons, exact Float32 PCM bytes plus onset list/length.
* 6 direct formant-stage fixtures x three variants = 18 comparisons, exact PCM bytes.
* Direct stage contracts: 180 worker/boundary checks on the independent patch and another 180 on the FFT+formant combination, including 8k through 384k, mono/stereo, lengths immediately around the scheduling threshold, 2/4/8 worker limits; monotonic cancellation and concurrent jobs pass in both builds.
* Existing offline_kernels and offline_budget_and_protocols pass (168126 checks in latter) on standalone and local all-five-patch native variants.
* Focused ASan/UBSan stage contracts also pass, with leak detection disabled in this environment. No leak check claimed.
* Full Desktop, device testing, other compilers/OS and actual recordings not verified locally. Synthetic fixture results do not prove universal internal numeric equality or subjective improvement. The tested exported audio is byte-identical; no musical algorithm was intentionally changed.

## Reproduce

From repository root, GNU C++ and Python 3 on Linux. For FFT+formants, use local checkouts with only the FFT header patch and with both changes; no Main merge is required.
```sh
python3 tools/native-formant-parallel/run.py --base /path/to/parent \
  --variant parallel=. --variant fft=/path/to/fft-only \
  --variant combined=/path/to/fft-plus-formants --out /tmp/formant-ab
python3 tools/native-formant-parallel/profile.py --base /path/to/parent \
  --fft /path/to/fft-only --out /tmp/formant-profile.csv
g++ -std=c++20 -O2 -fno-fast-math -ffp-contract=off -pthread -Inative/graph \
  tools/native-formant-parallel/stage.cpp -o /tmp/formant-stage
/tmp/formant-stage verify
```
The profile script instruments temporary sources only. All evidence is compact CSV; on A/B failure the runner retains differing PCM. No external DSP libraries, no new user controls and no Main merge.
