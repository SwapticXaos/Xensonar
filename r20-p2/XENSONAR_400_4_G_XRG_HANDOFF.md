# Xensonar 400.4 G-XRG — integration handoff

## Status

This is a conservative integration of Arena candidate G (Claude Opus 5.5 Max) into the **400.3 Protected Live** source baseline. It is intentionally **not** a synthesis with candidates A/C/H and it does **not** use 401 as its ancestor.

The goal of this first branch is causal: preserve G's runtime design, adapt only the real 400.3 connection points, then judge it by physical playing.

**Current validation state:**

- G production worklet/kernel source: preserved byte-for-byte.
- G ABI, preset compiler, ring transport and DestinationGuard: preserved byte-for-byte.
- G pure kernel harness: **7/7 PASS** when run independently in Node against the actual production worklet source.
- Selected legacy 400.3 static contracts: no new pass/fail regressions compared with untouched 400.3.
- Modified TS/TSX files were syntax/transpile checked; the pure XRG modules were typechecked with the available global TypeScript.
- **Full Vite/single-file application build was not possible in this environment** because the original source package contains no dependencies and the npm registry is unreachable here. Do not treat this source handoff as a built/physically tested HTML.

## What is intentionally preserved from G

The following copied files are byte-identical to candidate G:

- `xrg-governor.worklet.js`
- `xrgAbi.ts`
- `xrgPresets.ts`
- `xrgRing.ts`
- `destinationGuard.ts`

The G kernel therefore retains its original semantics:

- 4 role inputs / 4 role outputs;
- bounded SAB SPSC path when cross-origin isolation is available;
- stale-action drop and newest-first shedding;
- bounded actions-per-quantum and tones-per-quantum;
- importance-ordered partial degradation;
- resident player/secondary pool;
- real fade reserve for steals;
- player fundamentals protected from steal;
- bed passthrough on processor fault;
- panic/epoch fencing;
- no extra post-master transport.

## Patient-specific changes only

### 1. Real 400.3 role-ingress splice

`src/features/resonance/liveMastering.ts`

Each role now contains a unity splice between the existing role input and analyser:

`input -> splice(gain=1) -> analyser -> EQ -> roleGain -> premaster`

Before XRG engages this is functionally the old 400.3 path. G then performs its complementary `splice 1->0` / `engage 0->1` handoff and removes the silent legacy edge after the crossfade.

The existing analyser/EQ/role-gain/premaster/master chain is not replaced.

### 2. Xensonar lifecycle hook

`src/features/xensonar/implant/xrg/useXrgGovernor.ts`

- one governor per AudioContext;
- waits until all four real role junctions exist;
- compiles the real 400.3/401 WaveStarter manifest rather than G's demo manifest;
- `?xrg=0` disables the branch and leaves 400.3 baseline ownership intact;
- failed creation/engagement disposes the attempted governor and leaves 400.3 active;
- exposes `window.__XENSONAR_XRG__` only as a diagnostic handle.

### 3. Immediate keyboard Direct/Gliss only

`src/App.tsx`

For this first physical experiment G owns only immediate keyboard synth attacks after it is fully `engaged`:

- `keyboard-direct` -> `XRG_GESTURE.DIRECT`
- `keyboard-glissando` -> `XRG_GESTURE.GLISS`

The following are deliberately **not** migrated in this first branch:

- sample WaveStarter voices;
- Entrophon;
- Hold / modern special lane behaviour;
- non-keyboard WaveStarter triggers;
- Beat, Material, RFL or Forge generation semantics.

If G returns `STATE` while not engaged, the existing 400.3 browser/native/legacy chain remains the fallback.

If G returns `STALE`, `FULL` or `BAD`, that action is deliberately not replayed through Legacy. Falling back after a freshness/capacity rejection would recreate the stale replay/catch-up path the implant is intended to eliminate.

### 4. Local single-file AudioWorklet loading

Only `xrgGovernor.ts` differs from G itself.

The worklet source/DSP is unchanged. The loader adds the same patient-specific `data:` module fallback already used by Xensonar's existing C11 browser implant because Chromium-family browsers can reject a `blob:` AudioWorklet module under `file://`.

A small TypeScript DOM-typing cast around `AudioParamMap.get('engage')` was also added; runtime semantics are unchanged.

### 5. Destination ownership guard

The G `DestinationGuard` itself is unchanged.

The actual 400.3 patient contains several historical diagnostic/proof direct-destination edges that were not described to candidate G. For the **first physical experiment**, app integration therefore defaults to:

`xrgGuard=audit`

This lets the branch inventory any remaining direct destination edges without silently disabling unrelated proof/diagnostic paths.

Hard enforcement can be tested with:

`?xrgGuard=enforce`

The canonical `finalOutputTrim -> destination` edge is authorized as the audible master owner. Known zero-gain worklet smoke/keepalive edges are explicitly authorized as silent.

## Important runtime caveat: local file vs SAB

Normal Xensonar usage often opens the single-file HTML directly in Opera. Under `file://`, `crossOriginIsolated` is normally false. In that mode G uses its MessagePort fallback, **not** the hard-bounded SAB SPSC transport.

Therefore:

- improvement in a local-file run is meaningful;
- failure in a local-file run does **not by itself** falsify G's full SAB transport architecture;
- no candidate-C bounded-port-pool transplant has been added yet, because this branch is deliberately a pure G-first physical experiment.

## Actual G kernel harness results

Executed in this environment against the unmodified production `xrg-governor.worklet.js`:

- **T1 PASS** — 60 s, four stems bit-exact; 0 bed sample deviations; 3/3 expected sanitizations.
- **T2 PASS** — 269/269 actions accepted; 0 bed deviations; max 64 sounding voices; p99 ~212.5 us vs 2666.7 us quantum in this machine model.
- **T3 PASS** — 180/180 gliss actions; no late replay; last spawn tracks last event; 0 replay cloud.
- **T4 PASS** — 6/6 held fundamentals survive the storm; 0 remain after explicit key-up.
- **T6 PASS** — 10,000 records: 128 accepted / 9,872 producer rejects; stale backlog cleared with 0 replay; ring max 128; 0 catch-up after storm.
- **T7 PASS** — 0 zombies; 60/60 old-epoch records rejected; handoff error ~1.49e-8; fault leaves bed exact and player silent; one FAULT message.
- **T8 PASS** — 128/256/96/441/1024/2048-frame blocks all maintain invariants.

See the packaged `G_XRG_KERNEL_HARNESS.log` for the complete run.

## Legacy contract comparison

The same selected static checks were run against untouched 400.3 and this integration. Their pass/fail vector is identical:

- `check-wavestarter-9061-direct-contract`: baseline FAIL / G FAIL
- `check-wave-starter-9061-keyboard-runtime-parity`: baseline PASS / G PASS
- `check-app-audio-readiness-runtime-boundary`: baseline FAIL / G FAIL
- `check-live-master-bus-contract`: baseline PASS / G PASS
- `check-audio-graph-registry-contract`: baseline FAIL / G FAIL
- `check-entrophon-keyboard-chord-burst-guard`: baseline PASS / G PASS
- `check-wavestarter-direct-hotpath-react-state-isolation`: baseline FAIL / G FAIL
- `check-wave-starter-emit-attack-boundary`: baseline FAIL / G FAIL

The pre-existing reds are structural/string-contract reds in the original 400.3 package; this patch did not create new reds in that comparison set.

## First physical oracle once a single-file build is available

Do not optimize before this test.

Use the same musical setup on the same machine:

1. Beat + Material + optional RFL running.
2. Confirm the underlying bed is continuous before keyboard input.
3. Wild direct keyboard playing and repeated 15–30-key glissandi.
4. Listen specifically for:
   - physical audio burst/dropout;
   - Beat/Material/RFL interruption;
   - delayed replay after the hand has moved;
   - excessive missing attacks;
   - tails being audibly amputated;
   - unacceptable timbre deviation of WaveStarter presets.
5. Compare against `?xrg=0` on the same build.
6. First run guard in default audit mode; only then optionally repeat with `?xrgGuard=enforce`.

Primary verdict remains musical and binary: **does sound arrive, and does the system remain burst-free while being played as an instrument?**

## What not to do before that oracle

Do not yet:

- transplant A's LOD state machine;
- transplant C's bounded port pool;
- move the renderer native;
- rewrite the master;
- change preset voicing to chase synthetic benchmarks;
- expand G ownership to Hold/Samples/Entrophon/non-keyboard paths;
- add more diagnostics inside the realtime callback.

Those remain legitimate follow-up hypotheses, but mixing them into the first G test would destroy the causal value of the experiment.
