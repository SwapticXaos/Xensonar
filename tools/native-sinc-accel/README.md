# XG-SINC-ACCEL-01 — exact native Kaiser-sinc resampling acceleration

Parent `89f60b21d3223b3d7b895acdd4576bf106b7f93d`. Independent test branch. Only the sinc preparation/rendering and its single call site in `native/graph/xg_stretch.cpp` change. Neither Main nor the previous five test branches were modified. The two changes were measured independently before being retained together.

## Discovery

The previous formant profile found ~26ms for serial sinc table preparation and resampling after accelerated FFT. New direct baseline profiling of 172800 stereo output samples (3.6s at 48 kHz), step 1.25, showed table ~1.49ms and rendering ~27.39ms. For 480 stereo samples, table ~1.41ms and rendering ~0.07ms: the table dominates short jobs; the dot products dominate long jobs. At step 4, the wider anti-aliasing filter makes both more costly. See evidence/baseline_profile.csv.

## Changes and invariants

1. **Even Kaiser-window term reuse:** on the exact binary phase grid, (phase,k) reflects to (512-phase,1-k), negating d exactly. Share only the even Kaiser term; compute the signed sinc separately using its original signed argument (do not assume libm sin symmetry). Unmatched edge entries are computed normally. Roughly half the costly Bessel window evaluations are avoided, with no auxiliary cache or coefficient resolution change. At step 1.25, span 85, 43605 coefficients are still filled; 22059 window evaluations instead of 43605, plus unchanged I0(beta) once.
2. **Shared stereo coefficients and bounded output chunks:** interpolate each coefficient once for both stereo channels, retain each channel's original left-to-right tap accumulation and output conversion. Clip the tap-loop boundaries equivalently to the old per-tap skip. Each chunk writes disjoint samples in both planar channels. Existing OfflinePool, Export priority, chunks of 1024–8192 samples, no new pool, no additional threads beyond the pool cap, no per-chunk audio scratch or full-length intermediate. Short jobs (<4096 samples) and one-worker jobs keep a single render range. Existing per-1024-sample cancellation, after-join check, no escaped partial output. Filter creation remains per-job; no global or cross-session cache.

Unchanged: 512 phase intervals (513 rows including both endpoints), cutoff, Kaiser beta, filter width, tap order, float64 coefficients and sums, output float32, sample positions, phase interpolation, output length, pitch and time ratio. No algorithm approximations or new external dependencies. Existing floating-point configuration (-fno-fast-math, -ffp-contract=off) and standard round-to-nearest are assumed, as on the measured host. The original signed sinc arithmetic is retained; portability must still be verified through Desktop and other compiler builds.

Compile the stretch translation unit with `-DXG_SINC_FORCE_UNPAIRED_TABLE` and/or `-DXG_SINC_FORCE_SCALAR_RENDER` to restore either original calculation independently. Both together restore the original sinc implementation and produce identical test outputs.

## Direct stage measurements

Linux AMD EPYC 9V45 x86-64, GCC 14.2.0, GNU C++20 -O2 -fno-fast-math -ffp-contract=off, one warmup, medians of three timed calls per variant. Times in ms, 172800 stereo output samples, step 1.25. Base does not use workers for resampling.

| Worker slots | Base total | Table only | Render only | Both | Both speedup |
|---:|---:|---:|---:|---:|---:|
| 1 | 28.50 | 31.86 | 17.30 | 14.02 | 2.03x |
| 2 | 31.18 | 30.12 | 8.63 | 8.33 | 3.74x |
| 4 | 34.36 | 31.20 | 5.62 | 5.34 | 6.44x |
| 8 | 30.52 | 28.87 | 5.64 | 4.73 | 6.45x |

For four worker slots with 480 stereo samples, step 1.25: original 1.54ms -> both 1.04ms. At step 4, 480 samples: 5.18ms -> 3.03ms. Table-only preprocessing is ~1.47 -> 0.96ms (step 1.25 short case) and 4.95 -> 2.97ms (step 4 short case), rendering-only mostly leaves these short jobs unchanged. Larger jobs have fixture and host variance; table-only entire stage can be neutral/noisy because it affects only the setup. All variants retain exact table and output bytes.

## Complete native stretch pipeline

Same host/flags, one warmup and three measured calls per variant. `prior` = local combination of previous five test patches, `all` = all six including this one. The timbre patches do not affect native stretch directly but were present in that local stack. Four worker slots unless indicated. Times ms.

| Fixture | Main | Sinc patch only | Prior five | All six | Time reduction vs prior | Time reduction vs Main |
|---|---:|---:|---:|---:|---:|---:|
| Mixed stereo 48k, 2.4s, time 1.5 pitch 1.25 | 148.87 | 125.99 | 109.25 | 93.81 | 14.1% | 37.0% |
| Voice-like mono 48k, time 1 pitch 1.5 | 106.84 | 83.86 | 71.37 | 55.84 | 21.8% | 47.7% |
| Impulses stereo 48k, time .75 pitch .8 | 81.52 | 74.32 | 49.84 | 37.31 | 25.1% | 54.2% |
| Noise stereo 48k, time 2 pitch .8 | 157.61 | 142.35 | 105.56 | 83.72 | 20.7% | 46.9% |
| Voice-like stereo 44.1k, time 1.3 pitch 1.4 | 111.41 | 91.73 | 78.71 | 62.83 | 20.2% | 43.6% |
| Voice-like mono 96k, time 1.25 pitch .85 | 120.78 | 103.28 | 66.42 | 59.51 | 10.4% | 50.7% |
| Mixed stereo 48k, time 1.25 pitch 4 | 322.34 | 221.11 | 227.72 | 172.80 | 24.1% | 46.4% |

Pitch=1 control does not execute the new sinc path and shows minor timing variation (prior 65.65ms, all 68.12ms) despite identical output. No universal speed guarantee, short and multicore cases fluctuate. These are native CPU calculations on synthetic fixtures, not a UI latency or actual hardware quality assessment; the tested audio/metadata are byte-identical.

## Verification and reproduction

* 36 stage A/B pairs: exact full double table and PCM bytes.
* 36 pipeline A/B pairs: exact PCM and onset list.
* Direct independent reference: 17 step sizes, 1193751 double coefficients bit-identical; 192 PCM boundary/worker checks (mono/stereo, lengths 1 through 8193, worker limits 1/2/4/8, sample steps .25/1.25/4, around parallel threshold), cancellation and concurrent exports pass.
* Direct checks pass on the standalone patch, local all-six stack and both forced original paths. Focused ASan/UBSan checks pass with leak detection disabled. Existing offline_kernels and offline_budget_and_protocols pass (168126 checks in latter) standalone and local all-six.
* Full Desktop, device testing, other compilers/OS and actual recordings still pending.

Reproduce from repository root with GNU C++, Python 3. Single-variant comparison suffices; optional independent table/render checkouts can be generated by enabling the compile-time fallback macros for the opposite part (or applying isolated diff subsets). The recorded cases ran against independent source variants and a local all-six combination; no integration branch was pushed.
```sh
python3 tools/native-sinc-accel/run.py --base /path/to/parent \
  --variant candidate=. --out /tmp/sinc-ab
# Optional pipeline comparison including previous and full stack:
python3 tools/native-sinc-accel/run.py --base /path/to/parent \
  --variant candidate=. --variant prior=/path/to/prior-five \
  --variant all=/path/to/all-six --mode pipeline --out /tmp/sinc-full
g++ -std=c++20 -O2 -fno-fast-math -ffp-contract=off -pthread -Inative/graph \
  -DXG_BENCH_BATCHED_RENDER tools/native-sinc-accel/stage.cpp -o /tmp/sinc-stage
/tmp/sinc-stage verify
```
For the raw baseline profiling program, compile baseline_profile.cpp against the pinned parent graph (the program includes the private stretch implementation itself). The runner retains output bytes on mismatch. The direct profile data and evidence CSVs are from matched local native builds, not a Desktop release.
