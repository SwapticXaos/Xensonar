# XG-DSP-INTEGRATION-02 — seven-patch consolidation candidate

**Test branch only.** Common Main parent `89f60b21d3223b3d7b895acdd4576bf106b7f93d`. Parents: six-patch integration `7466a5154a1cda082786a5e0e40ff3878f3464eb` and isolated Morph `10208865576029e4352643327771f09b5baa2c6a`. Their changes have no overlapping paths. All source and benchmark blobs from both branches are retained exactly; this directory adds only measurement tools and evidence. No new DSP implementation, UI change, release, or change to Main or preceding branches.

The direct native build source blobs were individually checked against the pinned GitHub commits (source_blobs.csv). Common live graph sources were identical in both builds, compiled once and linked with the matching offline-kernel translation units. Linux AMD EPYC 9V45, GCC 14.2.0, C++20 -O2 -fno-fast-math -ffp-contract=off -pthread. Headless graph build used XG_HAVE_JSC=0.

## Offline correctness and speed

Fresh native A/B of the original FFT harness synthetic inputs, one warmup and three timed calls; median milliseconds.

| Operation | Main 1 worker | Seven 1 worker | Main 4 workers | Seven 4 workers |
|---|---:|---:|---:|---:|
| Stretch | 256.27 | 170.24 | 169.83 | 86.98 |
| Morph (horizontal only) | 256.57 | 202.74 | 107.86 | 94.84 |
| Extract | 65.81 | 43.61 | 38.43 | 26.30 |
| Spectrogram | 46.78 | 26.26 | 13.15 | 13.74 |
| Timbre | 800.51 | 420.97 | 269.87 | 151.58 |

All 10 case/worker A/B serialized outputs are byte-identical (including PCM, emitted metadata/analysis or spectrogram levels as applicable); all 5 operations deterministic across the measured worker groups. Existing offline_kernels, offline_budget_and_protocols (168126 checks), fft_accel_contracts (auto AVX), rt_callback_budget passed. The four-worker spectrogram shows no reliable incremental improvement; prior repeated experiment also found overlapping timing. Horizontal morph does not exercise the complex diagonal/formant/lift path where the isolated Morph patch had its largest measured benefit. See original patch evidence retained in this tree.

## Native graph under concurrent offline load (headless simulation)

A fixed graph of 32 oscillators through individual lowpass, gain and pan, shared compressor, stereo output. 48 kHz, 128 frames per callback (2.667 ms nominal period); fixed paced renderQuantum calls, ordinary OS scheduling, taskset CPUs 0–3 on a host with 9 available logical CPUs. No device I/O, JSC, bridge, GUI, live input or actual OS realtime priority. The background coordinator repeatedly runs the same native stretch (2.4s stereo), diagonal morph with formants (2.4s stereo) and HiRes timbre (1s mono) jobs on existing OfflinePool. No changes to pool policy. One process per trial; three alternating A/B rounds, 4s per condition, 1500 callbacks/trial. No load/control and 1/4-worker-slot configurations. Complete jobs counted inside the fixed measurement window; a job finishing after the window is excluded. No audio block is dropped by the harness: if late, it catches up. This is not a hardware-XRun test.

| Workers | Main jobs / 4s (median) | Seven jobs / 4s (median) | Main process CPU ms | Seven process CPU ms | Main missed deadlines (sum/4500) | Seven missed deadlines (sum/4500) |
|---:|---:|---:|---:|---:|---:|---:|
| 0 | 0 | 0 | 88 | 93 | 0 | 5 |
| 1 | 6 | 10 | 4090 | 4089 | 0 | 0 |
| 4 | 13 | 23 | 9292 | 9568 | 39 | 65 |

Median render P99 across three trials (us): idle 109/97, one slot 102/99, four slots 104/124. Median finish-from-scheduled-start P99 (us): idle 203/231, one slot 200/195, four slots 2450/3092. Four-worker render wall-time exceeded the block period once on Main and zero times on seven; most deadline misses came from wake-up/OS scheduling rather than graph computation. Idle candidate also had 5 late blocks including a host-preempted ~10.6ms render wall-time outlier, so tail variance is material. No assertion of fewer audio bursts. These are fixed-duration saturated throughput trials, not equal-total-work CPU trials; faster jobs produce more completed work. Process CPU includes live and background threads, can exceed wall time. All 18 trials returned the same deterministic live PCM FNV-1a-style 64-bit hash and peak; actual offline outputs are independently SHA-256 verified above.

Completed job median wall times while audio was rendering (ms, pooled across 3 trials):

| Operation | Main / 1 | Seven / 1 | Main / 4 | Seven / 4 |
|---|---:|---:|---:|---:|
| Stretch | 249.53 | 159.06 | 145.88 | 80.50 |
| Diagonal Morph | 878.14 | 530.45 | 431.28 | 268.50 |
| Timbre | 826.21 | 427.94 | 301.57 | 161.19 |

Conclusion: measurable throughput gain at one worker with similar CPU time and no missed synthetic deadlines. Four workers maximize throughput but more competition is visible, and deadline misses cannot be dismissed. Before any worker-policy change, reproduce with real device buffer, RT priority, a live session and matched Main/seven workload; record native XRun/Burst Clamp counters, callback tail latency, offline job wait time and process CPU. No default setting change in this branch.

## External reference comparison (re-run of Benchmark 01)

Same six original 2.4s 48 kHz synthetic input fixtures and analysis functions. Fresh matched comparison of Main and seven (each 1 / 4 worker slots) plus installed Rubber Band R2/R3 forced engine index, single-thread offline processing, and pinned Signalsmith Stretch 1.3.2 / Linear 0.6.6. Source and library hashes recorded. Same ratios, duration and formant settings when supported, different algorithm implementations. No claim that these are identical quality settings. One warmup plus three measured calls per case, same host, alternating forward/reverse ordering by fixture. Median wall ms:

| Fixture | Main 4 | Seven 4 | Rubber Band R2 (1) | Rubber Band R3 (1) | Signalsmith |
|---|---:|---:|---:|---:|---:|
| Tone stretch | 73.51 | 49.79 | 36.01 | 72.41 | 22.04 |
| Chord compression | 43.55 | 31.23 | 30.77 | 48.09 | 11.28 |
| Transient stretch | 62.92 | 37.43 | 12.89 | 52.70 | 21.23 |
| Tone pitch shift | 72.06 | 47.30 | 53.39 | 93.32 | 16.05 |
| Stereo stretch | 82.33 | 56.66 | 68.41 | 153.41 | 36.12 |
| Vowel shift + formants | 97.23 | 44.56 | 48.84 | 95.40 | 21.35 |

Seven with four workers finishes earlier than single-thread R3 in all six of these fixtures. It uses more aggregate CPU time than R3 in five of six; e.g. tone stretch 127.12 vs 72.41 CPU ms, vowel 107.16 vs 95.40. Stereo case is an exception (126.76 vs 153.42). Signalsmith is faster than seven in all six fixtures; R2 wins transient time. These are not generalized software rankings.

All 42 outputs exist, have the intended sample length, and are finite. All four XenSonar variant/worker PCM hashes per fixture are identical. Therefore quality measurements are unchanged vs Main for this selected dataset: e.g. <0.001 cent error on sine, sine residual -119 dB in tone stretch; transient 90% energy spread 3.65ms vs R3 9.75ms and SS 4.56ms, but transient peak offset 9.63ms vs R3 2.21ms and SS 0.77ms. Synthetic vowel upper-formant relative band energy change remains -8.33dB vs R3 +0.26dB. The latter is a fixed-band energy measurement, not direct formant-frequency tracking. Prior Benchmark 01 limitations apply. Real voice, instruments, transients, different pitches and blinded listening are future validation for quality changes. No change to musical algorithms now.

The external harness contains only the original project-authored fixture/metric code and wrapper; no third-party libraries are redistributed. Raw PCM produced on demand by the reproduction command. The first benchmark's independent FFTW comparison is not re-run in this follow-up; no new FFTW claim. Full host/DAW/device benchmarking remains a separate exercise.

## Reproduce

From repository root, GNU C++ and Python 3 (NumPy for external). Use exact checkouts and fresh output dirs:

```sh
python3 tools/native-dsp-integration-02/run_rt.py --base /path/to/main --candidate . --out /tmp/rt7 --cpus 0-3
python3 tools/native-fft-accel/run.py --base /path/to/main --candidate . --out /tmp/offline7
python3 tools/native-dsp-integration-02/external/compare.py --base /path/to/main --candidate . --signalsmith /path/to/pinned/headers --out /tmp/external7
```

Choose four CPUs actually present in your affinity mask; external library must expose pinned Rubber Band C ABI with R2/R3, matching hashes for comparisons. The RT runner outputs raw per-callback, job and deadline-miss traces; summarized measured data retained in evidence. No installed real audio device used here.

## Release boundary

This is a test branch, not a released version. Build all three platforms, investigate browser E2E failures relative to pinned Main (14 existing failures; six-patch run had one additional keyboard hang test failure and two first-attempt measurement flakes), validate actual Linux audio-device workload, then consider Main consolidation. Do not waive CI or change test assertions to get green. No release job requested.
