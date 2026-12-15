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
