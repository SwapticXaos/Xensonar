# Native stretch quality follow-up

Baseline is the previous head of the test branch, `17495abaf0fc8488af09590cf8a69648660ad116`.

## Transient placement

The time map places each detected onset at its proportional output time. A short unit-slope window around the onset preserves the local attack shape. Neighbouring windows reserve at least 10% of the interval between onsets in both time domains, including when compressing, so the map remains invertible. User-provided anchors remain segment boundaries.

Across nine synthetic renders (43 events, time ratios 0.30–2.40) the median absolute peak offset fell from 10.625 ms to 0.500 ms. The median 5–95% energy width was 2.771 ms in both renders. Each event used its own non-overlapping analysis window. The maximum absolute offset dropped from 45.500 to 0.854 ms. Rubber Band R3 measured 1.917 ms peak offset and 6.583 ms energy width in this fixture set on the same runner. The input material consists of seeded impulse-like bursts.

## Formant correction

The correction allows more attenuation on large pitch changes. Upward boost starts increasing above a 1.5× pitch ratio. The original maximum amplitude correction is approximately 18 dB in either direction and the new maximum is approximately 26 dB. The existing per-frame RMS normalization remains in place. The stronger upward restriction removed the larger band-error outlier seen when the gain limits were widened symmetrically.

Across the 27 initial tests the mean paired band-error change was +0.00003 dB, with a worst increase of 0.037 dB. In the 18-case second series the median paired band-error change was −0.380 dB and the mean change was −1.417 dB. The four 300 Hz cases at 0.67× and 1.7× pitch improved by 1.12–5.09 dB. Across all 45 synthetic cases the output peaks stayed within full scale. One case increased in RMS by 0.821 dB relative to the prior branch. Both suites informed the gain-limit choice.

## Verification

The native offline kernel suite includes five unevenly spaced attacks at two time ratios. The previous branch head failed the new 4 ms bound at 0.65× with a worst offset of 642 samples. The test candidate measured zero samples at 0.65× and 1.5× with the impulse fixture. See the [native comparison workflow](https://github.com/SwapticXaos/Xensonar/actions/runs/50028138822) for fixture-level results and the downloadable measurements. The stationary synthetic vowel measurements do not establish perceptual quality for recorded speech or instruments.
