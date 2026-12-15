# Linux desktop startup investigation – frozen baseline 3ec2601

## Scope

P1 fixes the proven exception escape in desktop_selftest_runner.js and switches progress
messages to one-way JUCE events. P2 adds opt-in HTTP, native message-thread and independent
audio sample-counter traces; no production audio render or scheduling changes. The existing
normal desktop workflow, audio thresholds and timeout remain intact.

The dedicated Linux workflow runs the *same* binary in five AB/BA pairs. A uses the original
GStreamer rank; B overrides xensonarsink's rank to zero. Both have diagnostics enabled and
fresh profile/JACK server, 48 kHz/512 frames, forced WebAudio, 5 s start delay and 150 s
deadline. All trials count; no retry is substituted for a failure. No Release job exists in
this workflow. Existing desktop workflow also skips release for branch pushes.

## Interpret results

- Compare process snapshots, sequence-numbered JS HTTP events, native stage events,
  JUCE heartbeat, independent AUDIO deviceSamples counter and GStreamer state transitions.
- Absence of HTTP trace alone does not prove a stopped JS loop: the network/server path can
  also fail. An in-use marker proves sink construction only, not selection or playback.
- gst-inspect verifies rank in the trial environment after the measured run; GStreamer logs
  must confirm whether WebKit actually honored the override.
- A low number of trials is an initial screen, not proof of stability or causation.
- The diagnostic build includes P1/P2, so the AB comparison isolates sink rank *within this
  build*, not the effect of P1/P2 versus the original baseline. Repeated original-commit
  trials and separate minimal WebKit probes remain follow-up discriminators.
- Timeout verdict is frozen at 150 s. Only then attempt bounded gdb backtraces before kill;
  stack capture cannot turn a timeout into pass. Unavailable ptrace is reported, not hidden.
- Pulse/PipeWire status is post-run host context, not proof of availability in the prior
  D-Bus session. Do not start a server or change production sink settings as a speculative fix.

No native DSP, Live attack/scheduling, buffer sizes, other audio checks or PR #56 changes.

## P4: targeted WebKit AudioWorklet workaround and new A/B experiment

Four timeout artifacts from run 49518476333 (01-A, 05-A, 06-B, 08-A)
contain the matching GStreamer state-transition / synchronous WebKit
callOnMainThreadAndWait stack signature. The sink is not a necessary
condition (06-B also hung). See upstream WebKit bug 328050 and commit
b24a1dee89f1d1aeb2c025e2c0c21233bc2e567e. The precise upstream function
is not symbolized in our runner's stacks; the workaround must be verified.

The new document-start script is injected only on Linux and only on the
expected top-level XenSonar document. It intercepts the real AudioWorklet
interface (not the general Worklet interface, Worker, URL.createObjectURL,
or XenSonar's native JSC AudioWorklet). Self-contained blob modules are
read on the document thread and encoded as data URLs before invoking the
real loader. Other schemes, receivers and arguments are preserved. No
fallback to blob on the data policy. This central boundary covers app
loaders, desktop rack tap, and the real MediaStream bridge without editing
the 10 MB generated browser index or changing the browser build. It adds
an asynchronous source-read/encoding step during cold module registration,
not on the render thread; that timing change is a possible experimental
confound and needs cold-load/first-note validation before any merge.
Relative imports from arbitrary blob modules are not supported by this
workaround; current XenSonar-generated worklets are self-contained.

Production Linux policy defaults to data. Blob control is selectable only
with XEN_DESKTOP_SELFTEST and XEN_DESKTOP_SELFTEST_WORKLET_URL=blob.

New run: 20 interleaved pairs (40 trials), same binary, original high-rank
sink in both arms, otherwise unchanged test settings. A = original blob
strategy; B = conversion to data. Actual loader URL schemes and policy
installation are recorded independently through the existing authenticated
HTTP trace. Both arms must have confirmed intervention and sink rank.
Missing trace is unconfirmed, not pass. All individual verdicts and
timeouts remain recorded; the experimental CI gate checks fidelity and
the candidate arm, not intentional negative-control failures. A run with
no confirmed control timeout cannot demonstrate removal of the deadlock.
The prior sink experiment remains available via --experiment sink
(with blob strategy fixed in both arms). No release or merge.

## Merge preflight (separate branch)

Run 49527016200 on 5d1b93e completed 40 trials: 11/20 confirmed Blob
timeouts, 0/20 Data timeouts; all ranks 756 and all policies confirmed.
Desktop #146 passed Linux/Windows/macOS, all six Linux probes, CTest
12/12 and native/Chromium comparison 31/31. Unit scripts 212/0 and Firefox
passed. Chromium E2E did not run: apt installation failed with HTTP 403
from Microsoft's Ubuntu 26.04 feed. Pin only the E2E runner to 24.04;
do not change thresholds or suppress existing browser failures.

Audit: the policy intercepts the real AudioWorklet prototype before the
desktop shim installs its own JSC worklet implementation. It therefore
covers the actual WebKit path even through the desktop tap and hidden
MediaStream bridge. NativeAudioWorklet, transport order, attack handling,
DSP, browser index and normal Web Workers are unchanged. Generated
modules are self-contained; arbitrary relative imports in blob modules
are not supported and same-content URLs can share module identity after
conversion. Keep this limitation explicit; no broad browser polyfill.
The source-read step changes cold-load timing; A/B confirms the workaround
but does not by itself prove physical first-note latency unchanged.

The independent first-note preflight uses one binary with five fresh
native-engine launches per mode. It exercises the real factory troodle
keyboard and Glass Kalimba keyboard selection, records first/warm key
submission and a fresh quiet-to-signal analyser observation on the
target processor, and exercises a new native -> WebKit MediaStream ->
native round trip. Measurements include analyser polling/IPC and test
observer overhead; they are not first PCM or speaker latency. No new
production instrumentation; no timing threshold invented. Review raw
metrics and failures; no automatic release or merge. Cold factory
preparation can have happened before the selftest body starts, so
powerClicked and readiness measurements are retained rather than
calling every first note a cold module load.

PR #57: all six changed files have identical Git blob SHAs in main at
3ec2601 and in the diagnostic candidate. Its content is already integrated.
PR #56: native_audio_shim.js remains untouched by this branch; stale
updater assertion already fixed on main. Keep the early handoff experiment
isolated and rebase against the eventual accepted main, with its own
latency acceptance tests.

Known confound in the original A/B: plugin inventory may persist outside
the fresh XDG paths. One successful trial selected a different LV2 effect;
all 11 deadlocks occurred before plugin scanning. Do not use the test
for strict amplitude comparisons across different plugins.
