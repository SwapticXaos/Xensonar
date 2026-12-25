# R3-B / Xensonar 400.6 transplant seam: clinical variant

This is a graft contract for **the described patient**. The actual 400.6 source, the
heard singlefile and the diagnostic ZIP are NOT in this repository. None of the
suggested recipient hunks below has been applied to the patient's build here.

## Where the tissue begins and ends

* Donor: `xnc_core.c` (fixed voice pools + non-waiting lane reads), `xnc_backend_pw.c`
  (one PipeWire client), `xnc_daemon.c` (32-byte commands), `bridge/xnc-ws-bridge.mjs`,
  `src/native/xncClient.ts`. The real 15-presets bank comes from the patient manifest.
* Recipient: preset/gesture/frequency/peak/requestedAtMs resolution in `App.tsx`;
  `useNativePlayerOwner()` owns the socket and reconnect; `useXrgGovernor(enabled)`
  returns role splices to 400.3 when the socket is open. Browser Beat, Material,
  RFL, bass, mastering, recorder and many older renderer classes stay in Chrome.
* Adapter: one routing decision at the already-resolved immediate SYNTH-preset
  Direct/Gliss callsite. The other classes never enter R3-B. Local STALE/FULL/BAD
  are terminal. Only unavailable/STATE may continue to G / browser implant / pilot / legacy.

The queueing path is:

```text
App decision -> WebSocket (bridge is open) -> UDP (best effort)
             -> daemon xnc_submit (possibly rejected) -> player lane renders
             -> native mixer -> PipeWire graph -> hardware
```

`NativeOwnerClient.playerAction()` returns a **local socket enqueue token**, NOT
confirmation from `xnc_submit`, a rendered voice, or a physical attack. The new
op=5 diagnostic probe distinguishes bridge-open from daemon-alive and reports
aggregate daemon admission, player block availability and PipeWire callback
counters. It is not an action ACK either. No extra message is sent by the audio
callback. It may fail without affecting audio.
The amended 144-byte snapshot uses its last 8 bytes for a daemon boot ID;
counter differences are valid only for the same boot ID with advancing
callbacks and a matching PipeWire graph-clock rate. Even then "0 skipped"
means only that THIS node saw no skipped graph cycles, not that the physical
device or Chrome was perfect. A responding daemon with zero callback progress
must be classified as audio-unverified, not healthy.

**Freshness repair in this review:** The original age-only 32-byte ABI reset
the gesture's apparent birth time at UDP arrival. A bridge stall could make a
100-ms-old keyboard event look 0 ms old. The patched client sets meta bit 8
and writes the input's `Date.now()`-domain birth time modulo 2^32 in the
formerly ignored word 2. The patched daemon compares it with its own
`CLOCK_REALTIME` on the *UDP control thread* before `xnc_submit()`. The
sender's original age still applies. This is same-host localhost only:
large wall-clock steps fail closed (drop), clock sync across hosts is NOT
supported. An old client/Singlefile without bit 8 remains compatible but
still cannot detect time spent in the bridge. Do not claim the heard graft
had this repair; it did not.

## What is clean, what is still coupled

* Passing the real preset bank and a 32-byte command on Direct/Gliss only is a
  small, meaningful transplant. The player's **native lane** cannot stall its
  **native device callback**. The non-migrated browser RFL still can stall the
  **browser graph**; both streams are still merged by PipeWire. The donor
  invariant was not broken; it simply does not cover the patient's Foundation.
* `enabled: state !== 'open'` is a React lifecycle decision, not an audio-sample
  ownership barrier. G's `disengage()` reconnects 4 direct role splices, then
  crossfades, then disconnects its 4 inputs/outputs. Around the 60+12 ms
  transition (and until the async completion) two graph routes exist under
  complementary gains. Record the start/end of this transition before deciding
  that a burst belongs to steady-state native mode.
* An `AudioWorkletProcessor` returning `true` can remain an active source even
  when disconnected. In the donor, `xrg-governor.worklet.js` returns `true`
  unconditionally. Disconnecting G's audible role edges need not stop its
  worklet processing or remove its cost. Observe G's `quanta` counter after
  disengage rather than assuming that work disappears.
* Native bridge `OPEN` does not prove daemon presence, a PipeWire link, or device
  output. `requestDiagnostic()` now proves daemon liveness with RTT-bound
  clock correlation, but not the final hardware link. A daemon that dies while
  the bridge stays open does **not** trigger the existing fallback. The hook
  should enter `candidate`, probe daemon + progressing callbacks, THEN set
  `native-verified` and start disengaging G. Do not interpret first WS OPEN as
  confirmed ownership. Sample `pw-link`/`pw-top` separately if needed.
  The donor bridge accepts **every** WebSocket Origin when started without
  `--origin`, including unrelated web pages. Launch the `file://` patient
  with `--origin null` (or the exact localhost origin). It still cannot
  authorize arbitrary other processes on the local UDP port; that is a
  separate local security boundary.
* There is no generation/lease carried in the native 32-byte command. On
  reconnect, an old tab/socket may still enqueue commands (the bridge accepts
  multiple clients). G and Native have distinct epochs. Add a lease to a later
  production ownership revision, not as an unmeasured change to this test.
* Browser with_drums MediaRecorder still observes only the browser master.
  It cannot be used as an output-vs-recorder equality oracle after the split.
* `file://`, `crossOriginIsolated=false`: C11 is on MessagePort. That changes
  overhead but neither proves nor disproves an output deadline miss.
* Singlefile: wrapping `g.playerAction()` captures calls going through G, not
  necessarily the same class set as the source-level App callsite. Native
  disconnect invokes async `g.disengage()`; a dead socket causes a page reload,
  potentially cutting Foundation/Tails. The source Hook's reconnect fallback
  and the heard HTML are **different experiments**. A steady-state burst after
  a *completed* disengage is meaningful; a burst around socket churn is not
  evidence of the same failure domain without event markers.

Donor defect, fixed in review round 4 (independent of the transplant): the slot
payload was plain `float` written by the lane while the mixer `memcpy`d it.
ThreadSanitizer reported the race (`lane_render` vs `lane_read`). Worse, with a
callback larger than the lane block (480/1024 frames, block 128) the writer's
horizon wrapped the 8-slot ring onto slots the current callback still needed.
Now: payload is relaxed `_Atomic float` inside the seqlock (race-free per C11),
the ring has 32 slots, and `lane_main()` never publishes block k >= mf/B + SLOTS,
so a slot is not reused while the mixer can still read it. A too-long callback
can only cost player audio (silence), never a wait. `make tsan` is clean.
The PipeWire backend also invokes `sched_getscheduler()` and
`sched_getparam()` on its **first** process callback and queries the realtime
clock for test windows. These are donor-level startup/measurement costs,
not an inter-lane wait. The new live counters add a few relaxed atomics per
callback; repeat the physical test with diagnostics both on and off before
claiming that instrumentation is acoustically free.

Do not confuse three contracts: fewer player nodes lowers **average CPU**;
G's admission/stealing gives **logical priority** within one callback;
only the native non-waiting mixer gives **temporal isolation** for the
Foundation that is **actually owned by that mixer**. In `--no-foundation`
mode it owns none of the patient's Beat/Material/RFL. PipeWire remains a
shared output scheduling domain with the browser client.

## -128 is not automatically an xrun

The 401 excerpt compares `currentFrame` to `lastContextEnd`. When the real
previous call was `frame=f, length=128`, a delta of `-128` means the next call
used the **same frame f**. It does NOT mean 128 device samples disappeared.
But first inspect the real `fence()` method: if it resets `lastContextEnd`,
the arithmetic may instead reflect bookkeeping. The `GapTrace` graft below
records the *actual consecutive process() arguments* independently.

The Web Audio 1.1 processing model calls a node once per render quantum and
advances the context's current frame at its end. Fan-out into two consumers
should reuse the node's rendered block, not legitimately call the **same**
processor twice at the same frame. Possible causes to test, not assert:

1. Repeated processing/implementation issue or graph rebuild during
   connect/disconnect (if independent `GapTrace` also sees repeated frames).
2. Existing `lastContextEnd` being reset/overwritten by `fence()` or session
   code (if independent trace is regular while old counter shows -128).
3. Node not active/pulled for some quanta then active again (forward jumps);
   suspend/resume or interrupted AudioContext, graph reconfiguration, audio
   service restart. Match with `statechange` and G hand-off markers.
4. A missed physical device deadline with a perfectly continuous
   `currentFrame` sequence (the graph can render k, k+1 on time *logically*
   while the hardware never got k on time). Conversely, a positive frame
   jump does not establish silence at the hardware.

The exact count match is clinically important: 652 `-128` observations =
652 Direct context fences, while 443 forward observations = 443 preserved
live gaps. Together with the quoted `if (gap > 0 && canPreserveLiveTimeline())
... else fence()` this strongly suggests that the **negative/same-frame
class** is what killed most Direct tails; the +1408 event is not the automatic
culprit. Without individual frame records or the entire `fence()` code this
is a falsifiable code hypothesis, not a proven per-event correlation or a
hardware-underrun count.

Two C11 profiles with equal histograms share a context, but equality of their
histograms is NOT proof of identical event timestamps. They need frame+epoch
records to check coincidence. The supplied 1095 gaps are not 1095 audible
bursts. The 207 started Direct reservations terminated by context fences are
real browser voice interruptions, not native-R3-B measurements.

## Install the clinical recorder in the patient's build

1. Copy `src/diagnostics/gapTrace.ts` into the C11 worklet bundle. At the very
   beginning of the Direct **and** Entrophon processors' `process()` (before
   their own `if (currentFrame !== lastContextEnd)`), call the trace's
   `observe(currentFrame, L.length, this.bridge?.epoch ?? 0)`. Create the trace only in
   the processor constructor. Expose `trace.snapshot()` through the already
   existing `DIAGNOSTIC_SNAPSHOT` MessagePort handler. Do NOT send a message
   in `process()`. It retains just the last 64 anomalies per profile.
2. Copy `src/diagnostics/seamSession.ts` and `nativeSnapshot.ts`. In the same
   lifecycle as `useNativePlayerOwner`, construct `new SeamSession({ctx, owner:
   () => ownerRef.current, readRfl, readGState, readGQuanta, readC11 })`. `readC11` maps the patient's
   existing snapshot to `{ direct, entrophon }` with `gaps`,
   `contextFences`, `startedFences`, `normalEnds`, `accepted`, and the new
   `trace` records. If a counter is not present, return `null` for that
   profile. Never turn "missing" into 0. `readRfl` reads the RFL controller
   state/committed-window count on the **control thread**; no per-grain React
   state updates. At the resolved App attack callsite call `seam.noteRoute(kind)`
   for `native-offered`, `native-local-queued`/`native-stale`/`native-full`/
   `native-bad` or the final `g`, `c11`, `pilot`, `legacy`, `excluded` branch.
   If C11 submissions can originate OUTSIDE that App callsite, increment
   `c11` there at the real submission site as well, tagged to avoid counting
   the same attack twice. Without full branch coverage the 605-vs-328 gap
   remains only partially attributed. This is one counter write per event,
   not a React state update. Start/stop the session with the Hook.
   The new `xncClient.ts` imports `nativeSnapshot.ts`; update that one path
   when copying the diagnostic variant into the patient's directory, in
   addition to the two existing XRG import-path adaptations.
3. On RFL enable/disable and committed-window transitions call
   `session.markRfl('enabled'|'disabled'|'commit')` from the control plane.
   Add a manual `session.mark('burst','heard at speaker')` button. Store
   `session.exportJson()` locally. This is the **same run**, not two
   independently captured diagnostic worlds. A click is delayed if the main
   thread stalls; treat it as an approximate timestamp.
4. Start the native daemon/bridge with the patched donor diagnostic op=5.
   Native counters are cumulative. Browser performance.now and native
   CLOCK_MONOTONIC are not assumed equal: each 500 ms snapshot records
   `[nativeMonoMs - responseTime, nativeMonoMs - requestTime]` as the possible
   clock offset. A burst can only be localized to the bracketing 500 ms
   window, not to an exact quantum. `AudioContext.getOutputTimestamp()` adds
   an output-timeline hint, not proof of physical coincidence.
   From the `native/` directory, `make xnc_daemon_pw` builds the real
   PipeWire binary; `make clinical-check` exercises the amended daemon/bridge
   with the deterministic sim backend. Distinct output names avoid Make
    reusing a stale sim binary when compiler flags change. Both tests require
    the patient's **real** `presets.bin`; clinical-check deliberately does not
    generate the Arena demo bank. This revised native
   code has not been compiled or physically tested in this sandbox.
5. Run three matched states: RFL off, RFL on-but-inaudible **while still
   rendering** (verify its commit/render counters continue), RFL on and
   audible. Hold Beat + Material constant. Keep the Native sidecar connected
   and G's hand-off **completed** throughout; record origin and epoch at each
   state. Repeat the same glitch/gliss test. If muted RFL changes the burst
   rate, it implicates computational/graph load, not RFL's acoustic sum. If
   only audible RFL changes it, also inspect limiter/level/output routing.
   If both are stable but fences continue, inspect C11 graph pulls separately.
   Optional D: leave RFL on; mute ONLY the C11 Direct/Entrophon outputs after
   their processors while keeping them pulled (verify `quanta` continue).
   If the speaker burst disappears while frame gaps/fences persist, fencing
   of those voices might itself be audible. A muted/optimized-away worklet is
   an invalid control because it changes the render load.

Observe jointly: Native command admission/rejection, player-block misses,
PipeWire skipped/late/over-budget callbacks; browser Direct+Entrophon traces,
RFL active/rendering, G state, AudioContext state and optional
AudioPlaybackStats; mark the actual heard burst. `WS OPEN` and a clean
browser MediaRecorder are not substitutes for any of these.

## Smallest **later** RFL transplant (NOT implemented here)

Do not put RFL into the old 32-byte PLAYER_ACTION path, the class-C secondary
voice pool, or `xnc_stem_push()` fed by per-block browser PCM. Those routes
either lose its committed semantics or keep its expensive rendering inside
Chrome. The real RFL producer source/assets were not supplied, so a
character-preserving port cannot be claimed.

Split the musical contract at an **actual** RFL commit point:

* Static/guaranteed bed: a cold-loaded, resident beat/material/essential-loop
  asset+clock in the native owner. It must never depend on a browser block.
  The synthetic `found_t` in this repo proves the architecture, **not** the
  patient's musical correctness. A browser-PCM stream feeding
  `xnc_stem_push()` only moves the failure into that stem.
* Dynamic RFL: preload/validate one genuine RFL asset bank at session start.
  Export a fixed record per *committed musical window*, not per audio block:
  `kind:u32, epoch:u32, sequence:u32, assetId:u32,
  nativeStartFrame:u64, durationFrames:u32, gain:f32, pan:f32,
  variantSeed:u32` (40 bytes, little-endian). Translate browser musical
  commits to the native **device** frame clock at a cold control boundary;
  never use browser `currentFrame` as if the clocks were shared. 32-entry
  queue, max 8 window activations per block, at least two native block
  lengths of lead, max 2 s ahead. Sequence and target start-frame must be
  monotone (otherwise a later window blocks an earlier one in FIFO). Full/old epoch/late/unknown asset =
  counted local reject. No catch-up. Already-committed essential loop stays
  in the guaranteed bed; optional dynamic detail may become silence.
* Third independent worker publishes bounded, timestamped RFL blocks into
  its own ring. The **same single native device callback** reads RFL ready
  or mixes silence; never calls/waits for the RFL renderer. Player is a
  separate lane, so a Player or RFL stall cannot delay the static bed.
  The corrected `xnc_core.c` slot ring (atomic payload + slot-reuse bound) is
  the template for this lane.
* Cutover requires an ownership lease and a sample-aligned crossfade between
  browser RFL and native RFL; do not leave both audible, and do not use the
  browser with_drums recorder as a reference for the new native stem.

`src/diagnostics/rflContract.ts` executes the *admission/expiry/isolation
policy* with synthetic audio and variable quanta. It does **not** render the
patient's real RFL and cannot count as a physical RFL transplant.

### Falsification rule for this clinical slice

If bursts bracket increases in Native PipeWire skipped/over-budget counts,
the suspected boundary may be the device graph/scheduler. If Native remains
regular while browser C11 fences increase with RFL rendering, browser RFL/
graph work is implicated, but not yet proven to be the hardware xrun. If only
`-128` increments without independent trace duplicates or output failures,
the currentFrame counter is likely measuring bookkeeping/pull semantics, not
the audible burst. If all counters remain regular during a marked burst,
look outside these measured domains (OS/device/output capture). A mismatch
must **falsify** the hypothesis rather than trigger an automatic RFL port.

## Review round 4: next experiment moves the foundation, not the diagnostics

The sidecar protects only the native player. Beat, Material and RFL still share
Chrome's render deadline, and the patient bursts more with RFL on. More seam
instrumentation cannot move that boundary. The smallest correction that tests it:

```
# 1. Record Beat + Material ONLY (no RFL, no keyboard) from Xensonar's own recorder,
#    convert to 48 kHz WAV, cut to whole bars:  ffmpeg -i rec.webm -ar 48000 -ac 2 bed.wav
make xnc_daemon_pw
./xnc_daemon_pw --presets presets.bin --pipewire --foundation-wav bed.wav --port 47811
node bridge/xnc-ws-bridge.mjs --origin null        # file:// patient
# 2. In Xensonar: MUTE its own Beat + Material (the native owner plays them now),
#    keep RFL ON in the browser, keyboard routed native as before. Storm the keyboard.
```

The owner renders the resident loop inline in the device callback (a pure
function of the frame counter, loaded cold before any audio thread starts).
There is no browser stream and no new output owner. Decision rule:

* **Native bed stays continuous while Chrome's RFL bursts**: the isolation boundary
  is proven on hardware. Porting the committed RFL lane (40-byte contract above)
  is justified.
* **Native bed bursts together with Chrome**: the shared domain is below both
  processes (PipeWire graph/driver scheduling, device, RT priority). Porting RFL
  would not help; fix the output/scheduling domain first.

Caveats: the loop has no clock link to Chrome's RFL (they will drift; this is an
isolation test, not a musical product). `--foundation-wav` and `--no-foundation`
are mutually exclusive. No resampling: the WAV must be 48 kHz.
