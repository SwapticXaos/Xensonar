# Xensonar 4011 B5 — Smart Merge EXP03 Handoff

Date: 2026-10-03

## Purpose

Create one clean Work/Astra-ready source trunk from the two current sibling branches without mixing in the newly audited Entrophon admission-policy repair yet.

## Parents

Common parent:
- `XENSONAR_4011_B5_CLAUDE_RESOLVE_ONCE_SOURCE_FULLBUILD.zip`

Primary epistemic/forensic child:
- `XENSONAR_4011_B5_SWAPTIC_CODETECTIVE_EXPERIMENT_02_SOURCE.zip`

Selective runtime child:
- `XENSONAR_4011_B5_CLAUDE_SALVAGE_R1_SOURCE_FULLBUILD.zip`

## Harness used for the merge

Primary workflow: repository-first / contract-preserving integration (Software, Data & AI Copilot style).

Validation discipline: Engineering Debug + TDD/Stop-the-Line.

Other installed coding harnesses were deliberately not used as the primary merge driver. Vibe Coding, Code Assistant, Vibecoder and Swaptic/Hades remain available for later specialized slices. Harness switching should be justified by a concrete method advantage, not done for variety.

## Merge construction

Three-way comparison against the common Resolve-Once parent found:
- Experiment 02 delta: 33 files
- Salvage R1 delta: 15 files
- overlap: exactly 1 production file
- expected source-union delta: 47 files

The only overlapping production file was:
- `src/features/xensonar/browserImplant/worklet/browserC11Host.ts`

Non-overlapping Salvage changes were transplanted byte-identically.

The C11 host was merged three-way, retaining both:
- Experiment 02 direct-mirror steady-state allocation removal;
- Salvage R1 control-plane dechat/cumulative counters/cold transport metrics.

Pre-handoff union verification:
- expected union files: 47
- merged union files: 47
- missing: 0
- unexpected: 0
- non-overlap identity mismatches: 0

## Explicitly included from Experiment 02

- allocation-free C11 direct-mirror target sync
- corrected diagnostic scheduler freshness
- stable F8/input event timing
- coherent live snapshot sampling
- post-master generation/time validity gates
- runtime pressure vs audible dropout separation
- associated forensics tests/reports

## Explicitly included from Salvage R1

- C11 success-path dechat / MessagePort piggyback result handling
- cumulative kernel-accepted / render-started totals
- transport available/capacity/peak-in-flight observability
- processor + generated worklet source/bundle matching Salvage R1
- fixed-record/message-port/ring transport changes
- `waveStarterDriveCurveCache.ts` and `resonanceRuntimeMath.ts` TS hygiene fixes
- Salvage R1 C11/live test updates

## Not included as a new behavior change

The audited Entrophon admission-policy issue is intentionally NOT repaired in this merge.

In particular this merge does not change:
- `requestedVoiceMultiplier` semantics;
- TransientRuntime occupancy accounting;
- C11 reservation ordering;
- attack latency policy;
- voice/partial prominence policy.

Those are the next Work/Astra implementation slice after this source trunk is fully rebuilt and revalidated.

## Merge-specific regression check

Added:
- `tools/audio/test-smart-merge-exp03-contract.mjs`

Expected result:
- Experiment 02 alone: RED (missing Salvage integration)
- Salvage R1 alone: RED (missing Experiment 02 integration)
- EXP03 merged source: GREEN

Observed: exactly that.

## Validation completed here

PASS:
- targeted TypeScript compile of the merged C11 host/processor/transport + Salvage TS-hygiene files
- `test-smart-merge-exp03-contract.mjs`
- Swaptic forensics integrity
- burst phenomenon separation
- dropout correlation validity
- destination guard retention
- audio traffic burst-window forensics
- stress comparison harness
- burst diagnostics boundary contract
- WASM smoke
- Entrophon WASM smoke
- OP3/browser-implant boundary
- Entrophon wave-only routing
- Entrophon live-voice contract
- Entrophon burst-cost source-shape guard
- Entrophon keyboard/chord burst guard

## Validation blocked by environment

The source archive contains no `node_modules`. `npm ci` was attempted from `package-lock.json`, but the package registry endpoint was unavailable with `EAI_AGAIN`.

Therefore tests/builds requiring `esbuild`/Vite could not be rerun here, including:
- C11 test harness dependent tests
- Entrophon cutover test
- full Vite/single-file build
- full project typecheck with React/Vite type packages

This is an environment/toolchain limitation, not a detected merge conflict.

## Known inherited red checks (not caused by EXP03)

The following checks are already identically red on both Experiment 02 and Salvage R1 and remain red here:
- `tools/check-scheduled-tone-lifecycle-boundary.mjs`
- `tools/check-audio-pressure-adaptive-admission-contract.mjs`
- `tools/check-holistic-capacity-first-admission-guard.mjs`
- `tools/check-keyboard-wave-admission-cold-report.mjs` (references an absent historical docs file)

Do not "fix" these merely to make the merge green. First decide whether each check is stale sediment or represents a currently desired contract.

## Work/Astra next gate

Before policy repair:
1. install dependencies from lockfile;
2. run the C11/Salvage focused tests;
3. run Experiment 02 forensics tests;
4. run full source typecheck/build;
5. generate fresh browser HTML;
6. only if this integration remains green, start the audited `requestedVoiceMultiplier` / semantic-admission slice.

Physical burst-free status remains UNPROVEN until the real browser/PipeWire qualifier is run.
