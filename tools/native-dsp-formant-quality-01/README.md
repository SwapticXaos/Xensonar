# Native DSP formant quality 01 (experimental)

Base: `91764e7a71d60b7fd33ab4a2df6c471233a6c74a`, the consolidated Main on 2026-12-17.
Native source blobs verified against GitHub: stretch.cpp `4ec40f73e90ec78425e80688ea570a040b7a5015`, stretch.h `38ee034b391a3dd250406ca4922ab074a86cde89`, FFT `53a58621cc08eb43d079cb389f5e23f8c997f499`, pool `c6e867d79421f6d6ac9856d0405bb0df2595b95e`.

## Change
The existing envelope estimate dilates and smooths a log-frequency magnitude envelope with a constant row radius, whose bandwidth in Hz grows with frequency. Narrowing the entire envelope caused large regressions at higher fundamentals. This trial instead varies the row radius with frequency: round(log1p(220 Hz / f) * rows / log-frequency span), clamped between two rows and the original radius. 220 Hz is a heuristic, not a physical or universal vocal model. Max filtering uses a short bounded window; averaging uses the same variable radius. The same envelope resolution applies to the original and shifted spectra. Gain clamps, per-frame level normalization, stereo linking, overlap-add, pool limits, resampling, transient mapping and formant-off path are unchanged.

## Measurements
Linux x86_64, GCC 14.2, C++20 -O2 -fno-fast-math -ffp-contract=off, NumPy 2.3.5. Stationary vowel-like harmonic stacks with known Gaussian envelopes; independent harmonic phase seeds by shape; 1.2 s, 48 kHz, central 400 ms measurements. The target is synthesized at the *new* F0 with the original absolute-Hz envelope, not the unshifted waveform. No sample-based voice corpus, dynamic formants or musical listening test yet.

| Metric (lower is better) | Main | Trial | Paired improvement |
|---|---:|---:|---:|
| Initial 27, median absolute band-level error vs synthetic target, dB | 3.539 | 3.158 | 27/27 |
| Initial 27, median harmonic-energy Hellinger distance (0–1) | .4073 | .3862 | 27/27 |
| Second series 18, median band-level error, dB | 10.296 | 8.596 | 10/18 |
| Second series 18, median Hellinger distance | .6097 | .6074 | 16/18 |

The 18 cases have different formants, bases and pitch factors from the initial 27; **not a final blind evaluation**, since we selected the conservative 220 Hz variant after reviewing both. Largest band-MAE degradation +0.955 dB; largest Hellinger degradation +.00294; one case (F0 300 Hz, pitch .67) loses an additional .857 dB RMS. No samples above full scale in the 45 stationary cases. The band metric uses a -120 dB floor and can be exaggerated if the target has no harmonics inside a particular band; the harmonic distribution measure complements it. Neither metric is a perceptual score.

Original integration-02 fixture (F0 120, pitch 1.25, 2.4 s) reproduced using its unchanged fixture and analyzer: relative band changes at 720 / 1180 / 2500 Hz, Main -0.770 / +0.356 / -8.335 dB, trial -0.673 / +0.453 / -7.046 dB. Upper-band shortfall reduced by 1.289 dB; Rubber Band R3 +0.255 dB in that previous comparison remains substantially closer to source for this particular band. Median pitch error ~0.00662 cents in both.
 
Other exploratory radii (fixed /8, /10, /14 octave, variable 150/300 Hz) are deliberately not shipped. The 150 Hz variant has larger typical improvements but worse outliers; the 220 Hz value is a conservative trade-off, not an optimal-fit claim.

## Contracts
- Existing native offline_kernels with added synthetic stereo-formant test: passes. Corrected upper-band level -12.013 dB vs original -5.664 and off -15.730 dB.
- 9 coverage scenarios, mono/stereo, 8/44.1/48/96 kHz, pitch down/up/unity, stretch/compress, tone/vowel/impulse/noise/silence/short clip: exact output lengths, finite PCM, exact off-path Main/trial, exact candidate 1/4-worker PCM, pitch-unity path exact, paired stereo preserved and silence remains zero.
- Compare `evidence/quality.csv` and `evidence/coverage.json`. Timing from quality sweep is not a controlled performance result.
- Separate original-fixture alternating timing trial (5 process trials × 3 measured renders per variant and worker count, median): 1 worker 117.28 → 109.88 ms wall, CPU 117.19 → 109.84 ms; 4 workers 54.49 → 56.12 ms wall, CPU 144.53 → 149.22 ms. Four-worker wall/CPU small regression (~3%); noisy shared host, not a speed claim. See evidence/timing.json.
- Desktop CI and representative real voice/instrument checks still required before Main integration. Transient placement remains separate.

## Reproduce
From candidate repo root, use a worktree of the pinned Main commit, and reuse the integration-02 external harness (requires Linux `librubberband.so.2`, NumPy; no Signalsmith needed for these tests):
```bash
git worktree add --detach /tmp/xg-formant-main-tree 91764e7a71d60b7fd33ab4a2df6c471233a6c74a
B="$PWD/tools/native-dsp-integration-02/external/stretch_bench.cpp"
for engine in main candidate; do
  G="$PWD/native/graph"
  if [ "$engine" = main ]; then G=/tmp/xg-formant-main-tree/native/graph; fi
  g++ -std=c++20 -O2 -fno-fast-math -ffp-contract=off -pthread -I"$G" "$B" "$G/xg_stretch.cpp" -l:librubberband.so.2 -o "/tmp/xg-formant-$engine"
done
D=tools/native-dsp-formant-quality-01
OPENBLAS_NUM_THREADS=1 python3 "$D/check.py" --out /tmp/quality-tune --engine main /tmp/xg-formant-main --engine candidate /tmp/xg-formant-candidate
OPENBLAS_NUM_THREADS=1 python3 "$D/check.py" --holdout --out /tmp/quality-second --engine main /tmp/xg-formant-main --engine candidate /tmp/xg-formant-candidate
OPENBLAS_NUM_THREADS=1 python3 "$D/coverage.py" --out /tmp/quality-coverage --main /tmp/xg-formant-main --candidate /tmp/xg-formant-candidate
```
