# XenSonar · Refactoring handoff
26 December 2026 · [SwapticXaos/Xensonar](https://github.com/SwapticXaos/Xensonar) · main `6034087f7f61a4ccd119ab00f0e507fbcb92b2ac`

## Decision

Keep one musical implementation. Bring Round C forward first, then integrate song structure separately. Let musical relationships become easier to discover through existing types, examples and tests. Leave the UI, persistence format and agent infrastructure alone during this work.

| Branch | Examined head | Decision |
|---|---|---|
| claude/peaceful-thompson-ay8zbi | [78dcc8c](https://github.com/SwapticXaos/Xensonar/compare/6034087f7f61a4ccd119ab00f0e507fbcb92b2ac...78dcc8c38dfc6eea897007f586889b4b4eb98ba1) | Already represented by #68, 5f36e3b |
| claude/practical-johnson-dhp87l | [c322bf5](https://github.com/SwapticXaos/Xensonar/compare/6034087f7f61a4ccd119ab00f0e507fbcb92b2ac...c322bf504169a3e4f55d817c1be1bbc9440b35e4) | Already represented by #67, ed4264a |
| feature/song-structure-ts | [14ae726](https://github.com/SwapticXaos/Xensonar/compare/6034087f7f61a4ccd119ab00f0e507fbcb92b2ac...14ae726bf25af9308200adc40a8c8551eb58502c) | Second integration, feature review |
| refactor/ts-round-c | [653f4c2](https://github.com/SwapticXaos/Xensonar/compare/6034087f7f61a4ccd119ab00f0e507fbcb92b2ac...653f4c262d60bfab7392c14f554423a4a1339bb1) | First integration, parity review |

## Integration sequence

1. **Establish the baseline.** On [main](https://github.com/SwapticXaos/Xensonar/actions/runs/51905908341), unit, HTML sync and Firefox smoke passed. E2E failed. No log or artifact was retrievable for the failing job during review. Capture fresh evidence at the pinned revision and compare the same scenario on C. Preserve first-run evidence and identify the failing test before attributing a regression. The [Snap job](https://github.com/SwapticXaos/Xensonar/actions/runs/51905908234) stopped at the exact-commit build-check prerequisite. Keep this release guard. Pages succeeded independently.
2. **Round C.** Check TS-MOD-42–45 against the baseline. In room 3 compare excitation timing, cooldown and re-entry. Change sample source during an outstanding decode and verify ownership. Round-trip World v1 notes and favourites. Compare resolved frequency, silence and pitch offsets in EDO, JI and a tritave with boundary shifts. Keep input fixtures and expected results independent of the extracted implementation.
3. **Song structure.** Integrate on a temporary branch from verified C. Merge both sets of manifest entries and test registrations. Keep src/ts/wave/songStructure.ts before src/rooms/00_song_parts.js. Regenerate index.html. These are the only three paths changed on both sides, including intervening main work. Check worker versus direct analysis in the built app because the worker serializes factories with toString(). Compare meter, tonal estimates and part relations after reorder, duplication, deletion, undo and reload. Check the user override and the ambiguous case in Firefox and desktop.
4. **Readability pilot.** Add a short worked example beside the existing types or tests. Ask “What makes B′ a return of B, and what changed?” Follow the reference by ID, separate an analysis result from the user’s choice, and identify which data the example cannot determine. Cross-check a second example asking which frequency a muted or offset step would produce. A recording alone does not establish a performance tuning. Preserve unknowns. Keep examples independent where the domains have no verified link.
5. **Evidence of improvement.** Compare current and revised trees with the same model, task, budget and fresh contexts. Record correct answers, unsupported claims, files opened and input tokens. Rotate order and repeat. Keep a change if correctness holds, no musical distinctions are lost and context cost falls consistently. Prefer reuse of existing exports. Add a read-only projection only if repeated navigation demonstrates a concrete need.

## Validation checklist

Use the repository setup for Node 22 and tools/slim. On each candidate run the applicable checks, then verify the combined revision.

```bash
npm run typecheck:runtime
npm run typecheck:wave
npm run build
npm run build:check
git diff --exit-code -- index.html
npm run check:arch
node --test tests/room_scope_integrity.test.cjs
npm test
./tools/run_e2e.sh
```

Check index.html against the committed candidate after regenerating it. Inspect the targeted TS-MOD-42–45 tests and the song_parts_reorder, tonal_map and song_part_variants cases. Require CI for the actual combined revision. These checks are proposed. This review used GitHub history, source files and workflow metadata only.

## Branch inventory

144 non-main refs. GitHub compare used the pinned main as base. 74 have unique commits, including 73 diverged refs. 68 are ancestors. Two reference histories have no common ancestor. Git counts describe ancestry. Squashed work can still appear ahead. Older branches are candidates for targeted research only. Recheck moving refs before integration.

| Branch | Ahead | Behind | Merge base |
|---|---:|---:|---|
| refactor/ts-round-c | 4 | 0 | 6034087f |
| feature/song-structure-ts | 13 | 2 | 5f36e3b8 |
| claude/peaceful-thompson-ay8zbi | 11 | 4 | be1ee9e5 |
| claude/practical-johnson-dhp87l | 2 | 6 | f2a41c6f |
| distribution/ubuntu-snap-stable-candidate | 2 | 47 | 751a75f4 |
| integration/snap-audible-clock-compat | 2 | 47 | 751a75f4 |
| diagnostics/snap-wave-editor-playhead | 5 | 60 | d448fe90 |
| distribution/ubuntu-snap-auto-edge | 1 | 60 | d448fe90 |
| diagnostics/build-parity-20261223 | 1 | 82 | 315bdb1e |
| fix/spectral-paint-adaptive-bass | 4 | 127 | 4d5d257d |
| test/xg-dsp-quality-measurement | 4 | 144 | 17495aba |
| fix/gb-00-green-build | 5 | 164 | be7bb15c |
| diagnose/rfl-exactly-once | 3 | 172 | b1002b67 |
| diagnose/rfl-timing-candidate | 2 | 172 | b1002b67 |
| fix/rfl-exactly-once | 3 | 172 | b1002b67 |
| diagnose/rfl-native-timing | 5 | 173 | 960fc060 |
| ci/rebuild-repair-index-2026-12-15 | 3 | 185 | 8b3c0bc6 |
| fix/ci-stale-contracts-2026-12-14 | 3 | 185 | 8b3c0bc6 |
| perf/live-directness | 1 | 186 | 9bbec36a |
| fix/desktop-selftest-bootstrap | 1 | 187 | 88f1845c |
| fix/live-room-185-and-linux-build | 2 | 224 | 35cf9767 |
| perf/spectral-cursor-zero-lag | 1 | 229 | 63be6f57 |
| perf/desktop-wave-editor-and-global-fluidity | 2 | 230 | bbda5ea6 |
| feat/spectral-stretch-and-cross-morph | 1 | 231 | b6f7eb9b |
| perf/desktop-playheads-and-room-loading | 1 | 232 | b505bd11 |
| fix/rfl-zombie-nodes-and-beat-protection | 1 | 235 | d94c65a6 |
| fix/review-native-cpp-ports | 1 | 236 | 4bd9bb18 |
| ci/auto-desktop-release | 1 | 239 | 5b1384cb |
| fix/native-rfl-cpp-realtime | 1 | 240 | 518a42bd |
| fix/native-rfl-beat-stability | 1 | 241 | 3e3fac9d |
| fix/linux-fullscreen-ewmh-and-installer | 1 | 242 | 6d6ba617 |
| fix/linux-default-native-and-clean-install | 1 | 243 | 995dbb55 |
| fix/linux-desktop-parity-audit | 1 | 244 | 5b8e3f6f |
| fix/linux-desktop-latency-staccato-gpu | 1 | 246 | 24a0a8fa |
| feat/dsp-patch2-and-lazy-fractalia | 1 | 294 | dd5b7da9 |
| fix/forge-playhead-and-fluidity-audit | 1 | 325 | 4d31299c |
| fix/audit-aistudio-optimize-liveroom-morph | 1 | 326 | acc48428 |
| fix/eliminate-playback-idb-and-raf-stutter | 1 | 328 | cec5b8de |
| fix/declick-stopfade-and-smooth-playhead | 1 | 329 | d81891f0 |
| fix/studio-declick-audio-timing | 1 | 330 | 3cdf50da |
| fix/play-declick-and-ci-e2e | 1 | 331 | 6f280d83 |
| fix/deep-debug-audio-perf | 1 | 332 | 86b7c3d9 |
| perf/spaint-dsp-hotpaths | 2 | 333 | 67c00a8e |
| feat/donor-dna-icon-and-smooth-worker | 1 | 334 | 4488a5a0 |
| fix/playhead-taktometer-play-spectral-perf | 1 | 335 | e730f6fb |
| fix/package-station-donor-bloat | 1 | 336 | 6c896b9c |
| feat/pulse-label-livegrid-workbench-header | 1 | 337 | 92dcabdd |
| feat/livegrid-toolbar-instant-undo-retune-quality | 1 | 338 | ec1c841e |
| fix/spaint-stable-layout-and-chaos-star | 1 | 339 | 1b73bb12 |
| refactor/fft-worker-audiocontext-css-unification | 1 | 340 | d4a69a23 |
| refactor/single-mask-and-wave-consolidation | 1 | 341 | 98b524fa |
| feat/root-pulse-taktometer-morph-ux | 1 | 342 | 2370ece6 |
| feat/forge-donor-harmony-ux | 2 | 343 | 6013b21a |
| fix/song-parts-drag-reliability | 1 | 387 | bc8d5191 |
| feat/song-parts-reorder-and-recorder-unification | 8 | 388 | babbbd2b |
| storage-opt-finish-and-tech-debt | 16 | 389 | 2f0a4056 |
| tech-debt-wave-1 | 1 | 391 | 9c5e269d |
| tech-debt-wave-2 | 2 | 391 | 9c5e269d |
| tech-debt-wave-3 | 4 | 391 | 9c5e269d |
| tech-debt-wave-4 | 5 | 391 | 9c5e269d |
| tech-debt-wave-5 | 7 | 391 | 9c5e269d |
| tech-debt-wave-6 | 7 | 391 | 9c5e269d |
| nodal-sound-design-and-emilia | 1 | 392 | 4186c8bc |
| mixing-desk-btn-and-nodal-studio | 1 | 393 | e040246c |
| oneshots-pullring | 1 | 394 | ed98e83b |
| oneshots-rack-handles | 3 | 395 | 033a7939 |
| quickrack-drag-handle | 2 | 396 | 47fd9818 |
| hotpath-pan-bal-02 | 2 | 398 | 60af5501 |
| rebuild-index-html | 1 | 399 | 7775e861 |
| mix-desk-02-pan-bal-01 | 2 | 400 | b6087648 |
| claude/inspiring-edison-qkyt6v | 4 | 513 | 8364c229 |
| claude/zen-pascal-kgsmmo | 1 | 882 | f2829659 |
| gpt-dub02 | 1 | 906 | d8250053 |
| codex/granular-sample-hold | 29 | 908 | 1b4961a1 |
| claude/adoring-babbage-mcqfc9 | 0 | 608 | d406387c |
| claude/blissful-heisenberg-x14y7g | 0 | 318 | 5429b9c3 |
| claude/charming-franklin-wouegz | 0 | 428 | cd4425c1 |
| claude/dazzling-hopper-arrww1 | 0 | 634 | 3433523c |
| claude/determined-davinci-odb0ga | 0 | 824 | cb4fd688 |
| claude/elegant-tesla-mylsiw | 0 | 373 | 3d78d07e |
| claude/eloquent-turing-pt64zz | 0 | 736 | c8ca576d |
| claude/epic-dirac-9tsq4b | 0 | 677 | 5242ef97 |
| claude/gifted-ramanujan-j1rsd4 | 0 | 295 | e46e4e2b |
| claude/gracious-cori-okf1pn | 0 | 715 | ac6dd385 |
| claude/gracious-faraday-axytfu | 0 | 344 | 723ab12f |
| claude/great-cori-sdjwjo | 0 | 402 | 2653146c |
| claude/happy-clarke-nrnefz | 0 | 685 | ee6fcc34 |
| claude/hopeful-goodall-gmy5z6 | 0 | 750 | bf4aedc1 |
| claude/hopeful-hawking-jc2g2n | 0 | 695 | 86085d37 |
| claude/keen-bell-cp7rbn | 0 | 630 | 71a8a350 |
| claude/keen-goldberg-uzk32g | 0 | 765 | 6c842555 |
| claude/keen-rubin-khceof | 0 | 308 | 1111f702 |
| claude/laughing-maxwell-9odnve | 0 | 828 | ce6d6b73 |
| claude/loving-cray-v8944u | 0 | 712 | 3405fad1 |
| claude/magical-euler-vj5md2 | 0 | 696 | 18667a85 |
| claude/magical-meitner-90pg83 | 0 | 869 | e03c4b34 |
| claude/optimistic-lamport-yfiq2e | 0 | 697 | 4f92dd68 |
| claude/optimistic-shannon-25kmdz | 0 | 606 | f1a7e080 |
| claude/pensive-davinci-pe2d3q | 0 | 757 | 17ffaa58 |
| claude/pensive-fermi-nio5w3 | 0 | 614 | 550d4d0f |
| claude/pensive-thompson-tcurka | 0 | 419 | 6d2f6af1 |
| claude/practical-dijkstra-j4hrr2 | 0 | 723 | d76c426c |
| claude/practical-feynman-d7b2h1 | 0 | 817 | 3c274347 |
| claude/quirky-bell-wvd5rk | 0 | 694 | 47c07f43 |
| claude/relaxed-bardeen-1xxhhr | 0 | 760 | cbe4a170 |
| claude/stoic-knuth-a6nx6f | 0 | 513 | 8364c229 |
| claude/wonderful-goldberg-qsf5hn | 0 | 695 | 424a4f23 |
| claude/wonderful-ritchie-kg5xfm | 0 | 506 | 3106b334 |
| claude/wonderful-wright-1dfq3h | 0 | 246 | 24a0a8fa |
| claude/zealous-bardeen-srtwvd | 0 | 694 | ef0c6f83 |
| diagnose/linux-desktop-startup | 0 | 176 | 5d1b93e6 |
| distribution/ubuntu-snap | 0 | 75 | 1bf47fd8 |
| distribution/ubuntu-snap-electron45 | 0 | 66 | 9fbea3fd |
| distribution/ubuntu-snap-integration | 0 | 60 | d448fe90 |
| fix/e2e-diagnostic-evidence-2026-12-16 | 0 | 130 | ad7a4938 |
| fix/linux-webkit-worklet-startup | 0 | 174 | 5b9558d1 |
| integration/snap-audio-lifecycle | 0 | 40 | b0d73116 |
| megacook/10x-perf-abjazz | 0 | 159 | 8e9c628e |
| release/2026-11-23-nodal-arch | 0 | 456 | e0740d35 |
| repair/avs-01-desktop-preview-clock | 0 | 62 | 404818e4 |
| repair/avs-02-preview-quanta | 0 | 61 | 7a6b62e5 |
| test/xg-dsp-integration-01 | 0 | 147 | 7466a515 |
| test/xg-dsp-integration-02 | 0 | 145 | 91764e7a |
| test/xg-fft-accel-01 | 0 | 153 | 282fe4b8 |
| test/xg-formant-parallel-01 | 0 | 153 | 0647e2a0 |
| test/xg-formant-quality-01 | 0 | 141 | 0177a323 |
| test/xg-morph-accel-01 | 0 | 153 | 10208865 |
| test/xg-sinc-accel-01 | 0 | 153 | 0663e45b |
| test/xg-timbre-harmonics-01 | 0 | 153 | ec3e5aa7 |
| test/xg-timbre-pitch-01 | 0 | 153 | ae667f6e |
| test/xg-timbre-plan-reuse-01 | 0 | 153 | 81ce354c |
| version/bass-drag-01 | 0 | 886 | 4b121765 |
| version/dub-echo-03-racklive-01 | 0 | 905 | d2d99c1b |
| version/dub-echo-04 | 0 | 901 | 34c5d1b7 |
| version/liveguard02 | 0 | 904 | 1b24ac66 |
| version/livepath-01 | 0 | 899 | 8b03b11f |
| version/livepath-02 | 0 | 898 | c076bdec |
| version/pkg-boot-tdz-01 | 0 | 884 | ca8b1f53 |
| version/thunder-hpp01e-noteclip04 | 0 | 817 | 3c274347 |
| version/w31-af01-ml01-kh04 | 0 | 906 | d8250053 |
| version/w31-milestone | 0 | 907 | c04c6e22 |
| version/xensonar-3.1.6-maerz | 0 | 908 | 1b4961a1 |
| reference/ts-400.2 | – | – | unrelated |
| reference/waypoints | – | – | unrelated |

