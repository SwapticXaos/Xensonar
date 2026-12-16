# XG-TIMBRE-PITCH-01 — independent native autocorrelation optimization

Parent: `89f60b21d3223b3d7b895acdd4576bf106b7f93d`. Independent of the FFT, harmonic analysis and FFT-plan retention patches. Only the hot autocorrelation loop in `native/graph/xg_timbre.cpp` changes.

## Rationale and contract

The preceding stage profile measured approximately 97.7 ms of lag correlation (100 ms total pitch estimation) per second of synthetic noise at 48 kHz HiRes, with one worker. This dominates that class of input. Group four adjacent candidate lags, reusing each input sample load and exposing independent accumulators to compiler SIMD/instruction-level parallelism. Each individual sum is still performed left to right with precisely the original number of products; the common prefix is followed by each lane's own remaining samples. Denominators, lag range, peak selection, interpolation, confidence thresholds, downsampling, filtering and fallback remain unchanged. No FMA/reassociation, new precision mode, skipped lags, CPU-specific instructions, new allocation or worker policy. Existing C++ FP flags are required. The same scalar loop handles the last 0–3 lags; compiling the timbre translation unit with `-DXG_TIMBRE_FORCE_SCALAR_PITCH` restores it for all lags.

## Measured native operation

Linux x86-64 AMD EPYC 9V45, GCC 14.2.0, C++20 -O2 -fno-fast-math -ffp-contract=off, one warmup, median of three measured direct native analyses of one-second synthetic fixtures.

| Input | Mode / workers | Parent ms | Candidate ms | Time saved |
|---|---|---:|---:|---:|
| Noise | 48k HiRes / 1 | 189.87 | 129.52 | 31.8% |
| Noise | 48k HiRes / 4 | 65.55 | 44.56 | 32.0% |
| High tone | 48k HiRes / 1 | 89.15 | 67.55 | 24.2% |
| High tone | 48k HiRes / 4 | 35.09 | 22.63 | 35.5% |
| Voice-like | 48k HiRes / 1 | 549.01 | 492.95 | 10.2% |
| Mixed | 48k HiRes / 1 | 825.23 | 777.60 | 5.8% |
| Low tone | 48k HiRes / 1 | 1311.13 | 1207.88 | 7.9% |
| Sweep | 48k HiRes / 1 | 212.58 | 185.71 | 12.6% |

All raw cases include 44.1k/48k/96k/8k, Standard/HiRes and 1/4 worker runs. Individual multicore timings overlap; mixed 4-worker -0.3% and stereo Standard 4-worker -6.1% medians show no reliable gain there. Keep based on repeatable noise/high-tone and single-worker improvements, not a universal promise. Output JSON and round-trip decimal referenceHz plus frame count match in every complete A/B fixture. No change to donor schema or resolution.

## Reproduce

From repository root (Linux with GNU C++, Python 3):
```sh
python3 tools/native-timbre-ab/run.py --base /path/to/parent --variant pitch=. --out /tmp/pitch-ab
python3 tools/native-timbre-pitch/verify_pitch.py --base /path/to/parent --candidate . --out /tmp/pitch-raw.csv
```
The second tool inserts a raw correlation-output hook into temporary copies only and tests the actual production function, including odd lengths, rate range, random, low signal, silence, sine and forced-scalar mode. The full-stack data in the shared benchmark folder compares isolated local combinations; no combined branch or Main merge was made.

## Verification

* 17 complete native A/B fixture configurations pass exact JSON SHA-256, frame count and round-trip decimal referenceHz equality.
* 540 direct calls to the actual production pitch function per build, including raw correlation arrays: parent, grouped candidate and forced-scalar candidate all produce identical 498480 raw bytes. See evidence/raw_pitch.csv.
* Existing offline_kernels and offline_budget_and_protocols pass (168126 checks in the latter); also pass in the local four-patch stack.
* Full Desktop, device testing, other compilers/OS and actual donor recordings remain pending. The synthetic timing data are native calculations, not a measure of UI latency.
