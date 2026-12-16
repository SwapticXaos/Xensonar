# XG-TIMBRE-PLAN-REUSE-01 — independent bounded FFT plan reuse

Parent: `89f60b21d3223b3d7b895acdd4576bf106b7f93d`. Independent of FFT acceleration, harmonic batching and pitch autocorrelation. Only the RealFft preparation in `native/graph/xg_timbre.cpp` changes.

## Rationale and contract

The original worker-local RealFft owns one plan. Within each frame, padded peak FFT and smaller residual/flatness FFT alternate. Because the plan is keyed by a single length, the old profile recorded 336 plan constructions for 168 frames. Retain the active plan and most recently used different length (two-slot LRU). On hit, swap the existing immutable plans. On miss, evict the previous slot and construct the exact requested plan. Scratch vectors still follow exactly the original resize/initialization path. This preserves all FFT lengths, windows, transform math, exported analysis data and worker concurrency. No shared cache, global lifetime, lock, background thread, or additional per-frame buffer. The slots are freed with the worker's local analysis state; a new request starts fresh. Compile the timbre translation unit with `-DXG_TIMBRE_FORCE_SINGLE_FFT_PLAN` to restore one-plan behavior.

Memory tradeoff: on Main a plan of N points carries N integers and N doubles of lookup tables (12*N bytes with 32-bit int and float64). At the max supported 131072 points, the extra retained plan is at most about 1.5 MiB of logical table data per worker (12 MiB across eight workers). With the previous SIMD FFT acceleration's packed roots the limit is about 2.5 MiB per worker (~20 MiB across eight). These are bounds on logical table storage, excluding vector/allocator overhead, not proportional to audio duration; scratch and frame allocation unchanged.

## Measurements

Linux x86-64 AMD EPYC 9V45, GCC 14.2.0, C++20 -O2 -fno-fast-math -ffp-contract=off, one warmup, median of three native one-second synthetic analysis calls per variant.

| Input | Rate/mode / workers | Parent ms | Candidate ms | Time saved |
|---|---|---:|---:|---:|
| Voice-like | 48k HiRes / 1 | 549.01 | 467.78 | 14.8% |
| Mixed | 48k HiRes / 1 | 825.23 | 782.81 | 5.1% |
| Low tone | 48k HiRes / 1 | 1311.13 | 1161.01 | 11.5% |
| Noise | 48k HiRes / 1 | 189.87 | 172.82 | 9.0% |
| Sweep | 48k HiRes / 1 | 212.58 | 189.45 | 10.9% |
| Mixed | 48k HiRes / 4 | 316.22 | 261.46 | 17.3% |
| Voice-like | 96k HiRes / 4 | 382.98 | 318.36 | 16.9% |

All complete A/B fixture JSON outputs, frame counts and round-trip decimal referenceHz match. Individual multicore timings can overlap. No unconditional performance guarantee, and the gain after a faster FFT constructor may differ. The changing-pitch fixture exercises changing FFT lengths. The shared benchmark folder contains the full-stack local measurement; no combined branch or Main merge was made.

## Reproduce

From repository root (Linux with GNU C++, Python 3):
```sh
python3 tools/native-timbre-ab/run.py --base /path/to/parent --variant plans=. --out /tmp/plans-ab
python3 tools/native-timbre-plan-reuse/count_plans.py --base /path/to/parent --candidate . --out /tmp/plan-counts.csv
```
 count_plans instruments temporary copies and reports construction counts and observed extra table capacities, not timing.

## Observed plan constructions and memory

Temporary constructor counter runs with 168 frames at 48k HiRes, counts per complete analysis:

| Input | Original / 1 worker | New / 1 worker | Original / 4 workers | New / 4 workers | Max extra table storage per worker on Main |
|---|---:|---:|---:|---:|---:|
| Voice-like | 336 | 2 | 336 | 8 | 384 KiB |
| Mixed | 336 | 14 | 336 | 20 | 768 KiB |
| Low tone | 336 | 2 | 336 | 8 | 768 KiB |
| Noise | 336 | 2 | 336 | 8 | 192 KiB |
| Sweep | 336 | 6 | 336 | 12 | 384 KiB |

At 48k in these fixtures, maximum measured extra capacity is 768 KiB per worker, at most 3 MiB across four workers. No extra scratch allocation. The reduced constructor count is directly measured; exact timing benefit depends on the FFT constructor/backend and material.

## Verification

* 17 complete native fixtures pass exact JSON SHA-256, frame count and round-trip decimal referenceHz equality.
* Existing offline_kernels and offline_budget_and_protocols pass (168126 checks in the latter); also pass in the local four-patch stack.
* Full Desktop, device testing, other compilers/OS and actual donor recordings remain pending. The synthetic timing data are native calculations, not a measure of UI latency.
