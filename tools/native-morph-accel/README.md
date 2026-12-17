# XG-MORPH-ACCEL-01 — bounded reuse of exact source spectrum calculations

Independent test candidate on Main `89f60b21d3223b3d7b895acdd4576bf106b7f93d`. The same morph translation unit was also tested above the six-patch integration commit `7466a5154a1cda082786a5e0e40ff3878f3464eb` without modifying that branch. The Main and integration versions of xg_morph.cpp have the same git blob `fcdf077b528e648535a4cfcbc658afd31bfbbe88`. Only xg_morph.cpp changes in the production path.

## Discovery

The earlier FFT profile attributed only about 28% of single-worker Morph time to FFT transforms. Temporary source instrumentation counted repeat evaluations of source-spectrum phase, magnitude and envelope calculations, especially when diagonal, fractional-time and multichannel/layer morphs access the same source frames.

Math calls per one warmup + one measured render (1 worker); instrumentation is for counts, not timing:

| Fixture / operation | Integration base | Both caches | Reduction |
|---|---:|---:|---:|
| Horizontal, atan2 | 8,797,454 | 5,544,440 | 37.0% |
| Diagonal, atan2 | 10,034,244 | 5,463,514 | 45.6% |
| Diagonal, log | 85,065,466 | 41,459,450 | 51.3% |
| Layers, atan2 | 27,747,182 | 16,544,318 | 40.4% |
| Layers, sqrt | 151,229,988 | 73,175,976 | 51.6% |
| Layers, log | 172,132,676 | 74,989,892 | 56.4% |

## Production changes

1. A direct-mapped, eight-source-frame per-channel phase cache stores the exact double result of the original atan2 for nonlocal source-frame/bin lookups. The existing current/previous-frame phases, output-state recurrence and stereo IPD logic remain unchanged.
2. A direct-mapped, 64-source-frame per-channel envelope cache reuses the unchanged EnvScratch result. The existing per-warp map and current-frame scratch remain as collision fallback, so a cache miss does not change mathematical operations or the original within-warp reuse.

Both caches are local to a single render pass and allocated only when needed. Source real/imaginary spectra are immutable during each virtual index lifetime. Before the existing virtual-frame compaction/index-recycling step, both caches are invalidated. No global cache, cross-job sharing, locks, additional worker threads, changed cancellation polling, quality-mode change, approximate functions, resolution change, or new external dependency. The existing ordinary floating-point configuration is required. `-DXG_MORPH_FORCE_UNCACHED_PHASE` and `-DXG_MORPH_FORCE_UNCACHED_ENVELOPE` independently restore the original calculations; both together serve as a reference control.

Maximum additional entry data for one stereo request with all three original bands active: approximately 2.5 MiB (phase slots: 8 × K × (sizeof(int)+sizeof(double)) per channel per pass, K=4097/1025/257; envelope slots: 64 × (512 doubles + frame tag/padding) per channel per pass). Allocator/vector overhead excluded. This is bounded independently of clip duration and number of morph layers. Other original allocations remain unchanged.

## Incremental performance above the six-patch stack

Linux x86-64 AMD EPYC 9V45, GCC 14.2.0, GNU C++20 -O2 -fno-fast-math -ffp-contract=off -pthread. Synthetic 2.4 s stereo mixed donor at 48 kHz unless specified; one warmup + three measured calls per variant (medians, ms). "Phase" and "envelope" are individual experiments; "both" is the retained candidate.

| Fixture / workers | Base | Phase only | Envelope only | Both | Time reduction |
|---|---:|---:|---:|---:|---:|
| Horizontal / 1 | 219.33 | 206.87 | 236.15 | 212.02 | 3.3% |
| Horizontal / 4 | 109.48 | 82.64 | 94.93 | 84.25 | 23.0% |
| Vertical / 1 | 108.21 | 110.61 | 112.94 | 108.04 | 0.2% |
| Vertical / 4 | 57.53 | 60.31 | 57.02 | 58.15 | -1.1% |
| Diagonal / 1 | 761.40 | 760.59 | 567.67 | 499.37 | 34.4% |
| Diagonal / 4 | 438.42 | 450.47 | 283.44 | 259.51 | 40.8% |
| Two lift layers + Cross Fuse / 1 | 1524.79 | 1491.90 | 1107.50 | 988.44 | 35.2% |
| Two lift layers + Cross Fuse / 4 | 911.80 | 852.84 | 566.36 | 584.20 | 35.9% |
| Integer-frame diagonal / 1 | 315.57 | 291.59 | 211.23 | 205.50 | 34.9% |

The isolated phase improvement varies with material. Combined complex-case results justify retaining both caches, not a universal speed guarantee. Envelope-only does not execute its new cache on horizontal formant-off fixtures; run-to-run variance is visible. An alternating three-round/three-rep recheck of horizontal at 1 worker showed 224.07 -> 208.67 ms (6.9%). Neutral/gain controls overlap in timing ranges but their median was ~0.6/0.55 ms higher in the recheck (8.50 -> 9.11 / 8.40 -> 8.94 ms); sparse warp 61.13 -> 61.69 ms. Very short mono case ~3.36 -> 3.58 ms (two measured calls). Do not claim a speedup for these cases; cache setup, code layout and measurement variance can matter at this scale. Inputs/output are unchanged. No dedicated real-time or UI speed claim.

Long diagonal (5.2 s, 4 workers) 883.67 -> 619.01 ms; 44.1 kHz 430.80 -> 268.02 ms; 96 kHz 466.04 -> 363.20 ms. Extended cases used one warmup + two timed calls per variant. Instrumentation confirmed identical virtual-frame compaction counts (42 across two renders of long, 18 across two diagonal and layer renders), exercising recycled indices.

## Standalone performance vs Main (original FFT)

| Fixture / workers | Main | Standalone patch | Lower time |
|---|---:|---:|---:|
| Horizontal / 1 | 265.49 | 243.77 | 8.2% |
| Horizontal / 4 | 97.58 | 85.84 | 12.0% |
| Diagonal / 1 | 824.99 | 633.69 | 23.2% |
| Diagonal / 4 | 436.31 | 290.29 | 33.5% |
| Layers / 1 | 1632.06 | 1114.39 | 31.7% |
| Layers / 4 | 900.94 | 576.29 | 36.0% |

These are separate matched runs; do not subtract times across the separate series to estimate the independent FFT gain.

## Verification

* 48 exact full-output A/B pairs for isolated phase, isolated envelope, combined and forced-reference paths above the integration stack (12 fixtures/worker groups).
* 6 exact standalone pairs and 7 extended integration pairs, including 44.1/96 kHz, stereo asymmetry, short mono, silence and virtual-index recycling on long clips. Five instrumented cases and 15 alternating recheck pairs also matched.
* Full binary output includes float PCM, peak and non-finite counter; frame length/channel count independently verified by the harness. Hashes prove equality on fixtures, not a universal proof of internal bit-for-bit state parity.
* Existing offline_kernels and offline_budget_and_protocols pass on both standalone and local stacked versions (168126 checks in latter). An initial invalid mixed-FFT-header standalone test build aborted; rebuilding the test translation units with the matched standalone FFT header resolved it (see verification.txt). This is a harness setup correction, not an ignored failure.
* Full Desktop platform matrix and actual recordings/device behavior remain pending.

## Reproduce

From repository root, GNU C++ and Python 3; use new output directories:

```sh
python3 tools/native-morph-accel/run.py --base /path/to/main --candidate . --out /tmp/morph-ab --split
python3 tools/native-morph-accel/profile.py --base /path/to/main --candidate . --out /tmp/morph-counts
```

To reproduce the incremental stack, use the pinned six-patch integration checkout as base and a local copy with only this xg_morph.cpp applied as candidate. Original raw timing series (including neutral/sparse rechecks), hashes and counts are under evidence/. The profile script instruments temporary sources only. All data are from direct native CPU benchmarks, not the user device or a released desktop application.
