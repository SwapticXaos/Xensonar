# Shared native timbre A/B harness

Each independent patch includes the same benchmark source and runner so the branches are reproducible separately. The identical files are merge-compatible. One-second synthetic donors; 1/4 worker slots, 8/44.1/48/96 kHz, Standard/HiRes. Linux GNU C++ -O2 -fno-fast-math -ffp-contract=off, one warmup, medians of three timed calls; exact JSON hash and referenceHz/frame count equality.

## Four-patch local combination (not merged)

`evidence/full_stack_*.csv` compares four local checkouts in the same round of measurements, 48k HiRes with four worker slots:
* base: Main 89f60b21d3223b3d7b895acdd4576bf106b7f93d
* prior: native FFT acceleration + harmonic batching
* prior_pitch: prior + pitch batching
* all: prior_pitch + bounded plan reuse

| Fixture | Main ms | Prior ms | Prior + pitch ms | All four ms | Overall time saved |
|---|---:|---:|---:|---:|---:|
| Voice-like | 166.92 | 123.75 | 119.58 | 110.04 | 34.1% |
| Mixed | 303.54 | 200.97 | 174.98 | 173.71 | 42.8% |
| Low tone | 386.81 | 244.77 | 246.39 | 214.74 | 44.5% |
| Noise | 71.40 | 52.36 | 46.89 | 32.19 | 54.9% |
| Sweep | 133.46 | 91.17 | 87.05 | 70.86 | 46.9% |

All 15 variant/case pairs match parent JSON and reported referenceHz/frameCount. Existing native offline regression suites pass on the all-four combination. Multicore timings fluctuate and not all increments yield significant improvement in every fixture. Do not add independent percentages; these are actual matched full-stack native times. No Desktop build, audio device or UI timing claims.

Reproduce with four local checkouts, parent and the three combined checkouts:
```sh
python3 tools/native-timbre-ab/run.py --base /path/to/parent \
  --variant prior=/path/to/fft-and-harmonics \
  --variant prior_pitch=/path/to/fft-harmonics-pitch \
  --variant all=/path/to/all-four --focused --out /tmp/stack-ab
```
