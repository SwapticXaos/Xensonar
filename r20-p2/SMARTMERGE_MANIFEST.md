# Xensonar 400.7 SMARTMERGE — comparison branch manifest

## Status

This is a **third comparison variant** derived directly from the verified Xensonar 400.6 Bluefield workspace-ready patient. It does not replace either isolated Arena R6 branch and should not be treated as canonical until physical comparison.

The merge uses the resident-Foundation / sovereign-owner development direction while transplanting the stronger block-publication and PipeWire separation rules identified in the parallel analysis. It also fixes the RELEASE-under-attack-saturation gap that both isolated R6 variants left open.

## What remains from the real Xensonar patient

- Existing `App.tsx` lifecycle and 400.6 Bluefield structure.
- Existing immediate Wavestarter connection at `waveStarterImmediateOwnerBoundary.ts`.
- Existing browser Foundation/RFL path unless the explicit Foundation test is started.
- Real native preset bank, byte-identical to the patient:
  - `presets.bin` SHA256 `78eab44bd6a467a2c67e07702f105224fed4ebb98de6dc3cd0facf5813743266`
  - `presets.json` is likewise preserved from the patient.
- No new native owner was invented for current Xensonar Secondary/particle audio merely to match an Arena laboratory interface.

## Architecture of this branch

```text
Xensonar browser
  Immediate Wavestarter / Player
        |
        |  bounded 32-byte command, fresh-or-drop
        v
  WS bridge -> UDP
        |
        v
NATIVE SOVEREIGN OWNER
  resident Foundation (optional physical test)
  + Player lane if ready
  + Secondary lane if a real caller exists / ready
        |
        v
     PipeWire

Owner waits on no dynamic lane.
```

### Publication

Each lane has 32 fixed slots and block-level ownership states. Plain float payloads are never simultaneously read/written. Producer and consumer do not spin. Busy/not-ready means local lane omission. Producer horizon is bounded to prevent overwriting data the current callback can still consume.

### Control / RELEASE

- Token bit 30 identifies Secondary ownership.
- Attack admission stops at 120 records in each 128-record lane queue.
- Eight records remain reserved for RELEASE.
- RELEASE can use the reserve; if the reserve itself fills, it fails immediately and increments `release_rej_full` — still bounded, no retry backlog.
- PANIC remains epoch-based and bypasses the lane command rings.
- Browser attack backpressure stops before browser control headroom; held-token knowledge is deleted only after `ws.send()` succeeds.

### PipeWire timing

Rendering and timing diagnostics are independent decisions. A valid `duration` and graph buffers are enough to produce the next buffer. Invalid/mismatched clock-rate metadata invalidates and reanchors timing evidence but does not itself silence Foundation. Callback progression, late intervals, skipped graph cycles, invalid positions and timeline resets remain separate facts.

### Takeover

The browser does not route Player attacks to native merely because the local WS bridge opened. `useNativePlayerOwner` first requires one bounded 144-byte daemon diagnostic reply. This is a cold ownership handshake, not a realtime dependency.

## Automated evidence in this workspace

Verified in the analysis container:

- native `make all`: PASS
- native timing tests: PASS
- resident Foundation asset isolation test: PASS, sample-exact Foundation across 96,000 frames while Player lane intentionally burns 8 ms per 2.67 ms block
- dedicated RELEASE reserve/token routing test: PASS
- publication probes: PASS at 128 / 480 / 512 / 1024 / 2048 callback frames
- 2048-frame publication probe: 3.57% local Player missing frames; Foundation contract unaffected
- browser -> WS bridge -> UDP -> real simulated daemon diagnostic/freshness chain: PASS
- ThreadSanitizer publication/asset runs: PASS; timing assertion is intentionally disabled under sanitizer instrumentation
- patient-specific boundary checker: PASS
- browser production Core Single-File build: PASS, 1290 modules, 3,495.83 kB

Not claimed verified in this container: compilation/running of `xnc_backend_pw.c` against real PipeWire headers, because `libpipewire-0.3-dev` is absent here. The provided scripts perform that build on the target Ubuntu machine.

## Physical comparison target

Start the Foundation sentinel/WAV experiment and reproduce the known condition: browser RFL active, Beat/Material context active, aggressive Wavestarter/keyboard/glissando.

The important measurement is deliberately minimal: **does the resident Native Foundation remain audible and continuous?**

If yes while browser dynamic audio fails, proceed toward an RFL lane under the same owner. If the resident Native Foundation also bursts, stop migrating browser code and investigate the owner/PipeWire/device deadline boundary.
