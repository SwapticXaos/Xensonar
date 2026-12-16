# XG-TIMBRE-HARMONICS-01 — independent native DSP test

Base: `89f60b21d3223b3d7b895acdd4576bf106b7f93d` (same Main parent as XG-FFT-ACCEL-01, not stacked on it).

## Discovery

The previous FFT acceleration improves full timbre analysis less than the other native offline operations. Profiling on the unmodified parent with a one-second synthetic donor (48 kHz, HiRes, one worker) identifies two distinct hot paths. Approximate mean stage times including one warmup and one measured analysis, in ms:

| Fixture | Harmonic projection + subtraction | Pitch estimation (including correlation) | FFT calls | FFT construction |
|---|---:|---:|---:|---:|
| Voice-like harmonic tone | 262.5 | 65.3 | 108.4 | 63.0 |
| Mixed tone | 507.0 | 89.2 | 140.8 | 80.7 |
| Low tone | 752.6 | 123.8 | 285.7 | 149.3 |
| Noise | ~0 | 100.0 | 48.1 | 33.5 |

These are instrumented estimates (not isolated additive measurements of complete UI latency). Correlation is nested within pitch, not an additional stage. Profile only the temporary parent copy.

## Change

Only `native/graph/xg_timbre.cpp` changes in the production path. Group four independent harmonic projections together to expose SIMD/instruction-level parallelism to the existing C++ optimizer and reuse the per-sample input load. Each lane maintains the original recurrence, double precision, accumulation order, phase calculation, and power accounting. Subtract the same harmonic components from the residual in exactly the original harmonic order; no reduction-tree reassociation. Process remaining 0–3 harmonics with the original scalar loop. No additional DSP library, CPU feature assumptions, heap allocations, worker threads, or changes to UI, sample rate, pitch detection, harmonic count, formant resolution, frame windows, serialization, or offline pool policy.

The original scalar implementation can be forced by compiling the timbre translation unit with `-DXG_TIMBRE_FORCE_SCALAR_HARMONICS`. No global flags are added; the existing no-fast-math / no-FP-contraction compiler configuration remains important. Scalar fallback is also used for the tail on normal builds.

## Results

Linux x86-64 AMD EPYC 9V45, GNU GCC 14.2.0, C++20 -O2 -fno-fast-math -ffp-contract=off, one warmup and three measured calls per case/variant. Timings are native analysis wall-clock medians, milliseconds; synthetic fixtures, not a recording of real speech or a Desktop UI response time.

| Fixture | Rate/mode | Workers | Parent | Candidate | Time saved |
|---|---|---:|---:|---:|---:|
| Voice-like | 48k HiRes | 1 | 633.31 | 439.24 | 30.6% |
| Voice-like | 48k HiRes | 4 | 181.19 | 159.97 | 11.7% |
| Mixed | 48k HiRes | 1 | 870.67 | 626.65 | 28.0% |
| Mixed | 48k HiRes | 4 | 319.75 | 268.31 | 16.1% |
| Low | 48k HiRes | 1 | 1295.70 | 962.92 | 25.7% |
| Low | 48k HiRes | 4 | 392.45 | 342.68 | 12.7% |
| Noise | 48k HiRes | 1 | 192.73 | 197.76 | -2.6% |
| Noise | 48k HiRes | 4 | 55.66 | 54.69 | 1.7% |
| High | 48k HiRes | 1 | 95.82 | 89.96 | 6.1% |
| High | 48k HiRes | 4 | 37.62 | 28.66 | 23.8% |
| Stereo | 44.1k Standard | 1 | 115.96 | 83.00 | 28.4% |
| Stereo | 44.1k Standard | 4 | 37.83 | 31.00 | 18.1% |
| Voice-like | 96k HiRes | 1 | 1260.74 | 923.71 | 26.7% |
| Voice-like | 96k HiRes | 4 | 380.72 | 256.64 | 32.6% |
| High | 8k Standard | 1 | 6.12 | 6.15 | -0.5% |

All 15 A/B scenarios returned byte-identical complete JSON plus matching frame count and double referenceHz as round-trip decimal. This proves output equality for the fixtures under this build, not a universal proof of internal bit-for-bit state parity. Four additional 48k fixtures (voice-like, mixed, low and noise) matched the original JSON after locally combining both this patch and XG-FFT-ACCEL-01. No combined branch or Main merge was made. Existing offline_kernels and offline_budget_and_protocols passed (168126 checks in the latter). Noise/high-short-path timings overlap or are near timer/host variance; do not claim a reliable gain for these classes. Full desktop, compiler/OS matrix, real audio recordings and device test still pending.

## Reproduce

From this branch's root (Linux with GNU C++, Python 3), point at an untouched parent checkout:
```sh
python3 tools/native-timbre-harmonics/run.py --base /path/to/parent --candidate . --out /tmp/timbre-ab
python3 tools/native-timbre-harmonics/profile.py --base /path/to/parent --out /tmp/timbre-profile.csv
```
Raw measurements and hashes are in evidence/. On comparison failure, the harness retains both JSON outputs. The benchmark does not require the desktop application or additional DSP libraries.

## Further independent experiments (not implemented)

1. **Pitch autocorrelation:** noise and weakly tonal inputs spend ~100ms per second of analyzed HiRes audio in pitch estimation. Evaluate independent adjacent lag accumulators together while preserving order within each lag. No alteration to pitch thresholds, confidence, search range or fallback filter.
2. **Bounded FFT plan retention:** RealFft switches between padded peak FFT and smaller residual/flatness FFT each frame, reconstructing plans. The baseline profiler measured 336 constructions for 168 frames. Prototype two worker-local immutable slots keyed by exact FFT length; quantify additional memory before keeping. This is complementary to both patches.
3. **Stretch/morph non-FFT work:** attribute formant envelope and transient/phase calculations separately in actual pipelines. Separate optimization and musical-quality changes (time stretching external benchmark already differentiates these concerns).

## Decision

Keep harmonic batching as a test candidate because tonal fixture gains exceed timing noise without losing any exported analysis data. No change to pitch, frame count, harmonic count, or quality policy. No merge until desktop verification.
