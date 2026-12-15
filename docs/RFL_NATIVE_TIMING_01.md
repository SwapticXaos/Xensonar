# RFL-NATIVE-TIMING-01 — discovery, not a repair

Frozen baseline: main 960fc0603fa109b45771bfa604f8ae5ca430af7a.
Reported: factory synthetic Root Follow Loop feels stuttering, late and
less precise in Desktop than Browser. This is not a report about the
granular resident path or single keyboard attacks.

## Phase 1: native-renderer discriminator
Run tools/native-ab/rfl_timing_matrix.cjs against the unchanged xg_render.
96 cases: pre-existing lateness seeded by inaudible structural batch
(0/25/80 ms), arrival lag (0/8/25/50 ms), timestamp lead
(18/30/40/55/60/61/80/120 ms). Actual sample onset and duration, not
analyser polling. Separate still-future (>=15 ms remaining) from overdue
events. Controls: no lag, 120 ms lookahead, and a late immediate note
that must retain duration. Three identical 32-note 120 BPM 16th grids:
unstamped, stamped-clean, stamped with controlled history and lag. Keep
original scene JSON and PCM. This is an induced counterexample test, not
an estimate of incident prevalence in the app. No production code change.

## Phase 2: real RFL under comparable environments
Use exact shipped factory composition config (export hash, event IDs,
tracks/presets, BPM, time mode, swing/attack offsets, root trajectory,
raster, governor settings); fixed root first, then reproducible root
changes. Use same commit and fresh session, same sample rate 48 kHz,
output routing, comparable buffer (record actual), and no FX or additional
lanes at first. Chromium, Desktop real WebAudio, Desktop native. At
least 3 compositions: sparse, syncopated, dense/polyphonic, using real
factory IDs resolved from shipped bank. Include one-note calibration,
then 60 s per condition, >=5 paired runs; keep cold separate. Add drums
and bass, moving playfield, and deterministic main-thread stalls
(10/25/50 ms) separately. Randomize/counterbalance order. Verify active
backend and actual selected RFL render route; don't substitute granular.

Per event: immutable score beat and expected frame from transport anchor,
planner window and event ID, scheduler wall time and context time,
requested onset/duration, batch ID and stamp, native arrival/render
frame, applied shift and node, first actual nonzero PCM frame from
isolated voice or RFL bus with template matching. For chords preserve
individual note IDs or split stems; don't infer onsets from a master
analyser. Capture independent reference beat on same audio clock and
physical device monitor if accessible. Native preallocated bounded
trace or external loopback; no logging or allocation on render callback.
Compare observer-off vs observer-on. Retain all missing and duplicated
events, clock progress, overruns, underruns, graph churn and queue stats.

Separate fixed phase offset, drift slope, de-trended jitter (median,
MAD, p95/p99 abs, max), adjacent inter-onset interval error and chord
spread. Score alignment with actual tempo/phase and deliberate swing;
do not re-fit per event or hide missed notes. Native PCM before device vs
output monitor distinguishes rendering error from device interruptions.

## Interpretation
- Score times wrong before dispatch: planner/transport/raster owner.
- Correct score and dispatch, timely arrival, shifted PCM correlated
  with native timeShift: explicit scheduled-vs-live semantics candidate.
- Late arrival and gaps: IPC/main-thread scheduling/horizon.
- Correct engine PCM but broken output monitor: device/buffer underruns.
- Stable fixed delay: latency, not jitter.
- Direct path fails but resident granular control stable: route-specific.
- No reproduction: report limitation, compare user build/device/session.

No modification of timeShift, clock PLL, scheduler horizon, DSP,
WebKit workaround or main. Do not mix PR #56 with this investigation.
A product fix requires reproduction in real RFL, a minimal isolated
countermeasure and regression tests preserving immediate live attacks.

## Phase 1 result, run 49563782158
96 cases, 69 timely, 31 timely shifted, max timely shift 79.333 ms,
all pulse durations preserved in timely cases. Both 32-note controls
exact; stamped-history grid 49.333 ms peak onset error and 41.333 ms
peak interval error, all 32 notes timely and present. Artifact 16891078121.
This proves an induced native rendering defect, not its real-app frequency.

## Phase 2a: first real-app discriminator
The probe-only binary embeds the existing --probe build, not a released
index. It uses z7(4), __xenStarterDemoComposer and L9e exactly as the
shipped starter renderer (Random Demo A, 31 EDO jazz, JI baroque fugue).
Temporary material entries only own the original direct synth score;
their PCM is not the synth path. Two fresh launches in each desktop mode
in ABBA order, plus two Chromium controls; 12 seconds per composition.
Fixed root first. Capture full config, phase, scheduler windows, actual
cSe note calls, source.start arguments and native node IDs. This is a
short pilot, not the previously planned 60-second confirmatory matrix.
The optional XEN_RFL_TRACE macro instruments atFor without changing
the branch decisions; fixed-size immutable published prefix, no allocation,
I/O or locking in the recording path, dump off render thread at report.
Context CSV records actual apply frame/time, stamp and applied time.
An applied start is not yet a per-voice PCM onset; compare with Phase 1
and add a real PCM/device capture only after this pilot. No production
patch, no main merge, no release. Fail on missing actual RFL scheduler
or wrong engine; inspect missing joins, trace overflow, score/phase and
backend errors before interpreting. Observer overhead remains a possible
confound and needs an uninstrumented repeat for final causal acceptance.

## Phase 2a result, run 49576981527 (1059ffa)
All six real sessions completed; the join tool crashed on a duplicate
node keyword, corrected without changing raw data. Independent rejoin:
695 native notes, 1560/1560 source starts matched, 0 shifted, min
remaining lead 73.778 ms, zero trace overflow. Neither start nor envelope
timeShift explains the quiet pilot. 658 expected score attacks within
the trimmed native observation spans, zero missing. Four callback
overruns in each native session occurred before measurement. Do not
reinterpret the induced counterexample as a reproduced user symptom.

## Phase 2b: PCM and controlled load discriminator
Two native quiet controls, native 25ms and 50ms main-thread stalls
every 700ms (logged separately), two WebAudio quiet controls, two
Chromium controls. Same three factory scores, 12s each. Do not pool
stress and baseline. Enable existing native CPU timing telemetry.
Diagnostic-only graph PCM (before resampler) and native host PCM
(after resampler/guard, before the rest of the JUCE rack) use preallocated
stereo buffers; callback rows carry actual frame ranges, rate, wall
duration and CPU duration. Immutable prefix is published atomically
and dumped off the audio thread. No sound-device monitor captured yet.
Equal-rate single-context aligned runs can be compared sample by sample;
do not infer physical output or exact per-voice PCM onset from a mixed
signal. Report partial/incompatible alignment and overflow explicitly.

## Candidate audit: b1002b6
The new Main was published independently. The diagnosis branch is frozen at 5623d04. This new branch is based on b1002b6, preserving its actual scheduler and engine changes. Only diagnostic instrumentation is transplanted; removing instrumentation from xg_engine.cpp reproduces the exact Main source. Same six desktop conditions and two Chromium controls as Phase 2b; compare with run 49589332705 (different runner, not randomized between versions). In a separate job compile the exact 960fc06 and b1002b6 native graphs on the same runner, render identical 96-case and grid matrix, plus independent edge scenarios with prior automation and split start/stop. A green diagnostic collection does not imply absence of score duplicates. Inspect results, do not mix the investigation branch into Main or release its probe binary.
