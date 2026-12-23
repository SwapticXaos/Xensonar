# XenSonar Ubuntu Snap handoff

23 December 2026 · Repository `SwapticXaos/Xensonar`

## Resume here

Use `integration/snap-audio-lifecycle` for the next Snap and Desktop work. The release objective is an installable, strictly confined XenSonar Snap in Ubuntu App Center. The immediate objective is to verify the audio lifecycle candidate, then obtain a practical Wave Editor check on Stefan's Ubuntu machine before a Stable release. GitHub Actions handles package transfer. Keep package provenance and test results tied to the exact code commit.

| Branch or version | Exact reference | Role |
| --- | --- | --- |
| Lifecycle candidate | `a8a6c0f8d5443ef350b9d46c5b2ed58e8f8e6524` | Stable-grade build with the audio lifecycle fixes and all confined Snap checks |
| Playhead baseline | `751a75f47208a4e66cfc4fdd50560a594dd02e90` | Tested Desktop/Snap baseline, plus the shared Visual Clock and Electron output-timestamp integration |
| AI Studio Main source reviewed | `a9badd8702a73d4b14e3759efa3c3ab46f738215` | Gemini's lifecycle fixes and experimental changes to audio output routing |
| Store `latest/edge` revision 4 | `751a75f47208a4e66cfc4fdd50560a594dd02e90` | Published baseline for a practical playhead comparison |
| Earlier Stable-grade build | `e7b0ce8c20e1901c82be045c300241e879af5cec` | Packaging reference based on the playhead baseline |

The handoff is a documentation-only commit on both branches. The code SHA in the table identifies the candidate and its CI. A subsequent code change needs verification on its own SHA.

## Implementation and evidence

| Area | Candidate behavior | Source |
| --- | --- | --- |
| Melodic Sample Preview | Both pitch and tempo previews close temporary contexts on missing buffers and decode or setup errors. Successful playback retains its scheduled close. | `src/rooms/03_canonical_melodic_samples_and_export.js` |
| Quickrack, Material Loop Editor | Stop and Dispose release a context immediately during pending `resume()`. The newest start owns the transport. Partial setup failures release the context and propagate the active error. | `src/mix/03_quick_menu__after_eq-core__after_eq-ui.js` |
| PsyLab metronome | Stop invalidates pending initialization and queued beat callbacks. An immediate restart has its own generation. The shared Live Room AudioContext stays with its owner. | `src/post-oct/034-xen-room-psylab.js` |
| Build and packaging | Regenerated `index.html` matches both build paths. `snap/snapcraft.yaml` uses `grade: stable` with `confinement: strict`. The Desktop workflow builds and tests the Snap on the integration branch. | `index.html`, `snap/snapcraft.yaml`, `.github/workflows/desktop.yml` |

The same six tests in `tests/audio_preview_lifecycle.test.cjs` failed 6/6 on the Playhead baseline, passed 3/6 on Gemini's Main commit, and passed 6/6 on the candidate. Main still failed early context release during Quickrack Stop/Dispose, context release after a buffer error, and immediate PsyLab restart. The test is registered in `tests/GREEN_NODE_TESTS.txt`.

The TypeScript check and all 247 local test files passed. Four targeted Chromium E2E tests passed for Loop Editor bars, room transitions, Wave Editor playhead, and the PsyLab click staying out of recordings. An instrumented Chromium probe opened and released all 48 temporary contexts across 12 cycles of missing Melodic Sample previews and Quickrack Stop/Start. A further 12 PsyLab → Live Room cycles left one shared AudioContext open before and after, with zero uncaught page errors.

Gemini's AudioSafety routing is a separate audio change. A 48 kHz Chromium offline render of the exact 12 Hz high-pass and 4× waveshaper chain measured +1.45 dB at 20 Hz and +0.75 dB at 30 Hz for amplitude 0.25, and about 0.91% THD for a 440 Hz sine at amplitude 1.0. The lifecycle candidate uses the existing output path. Evaluate audio character, native route behavior and processing cost before considering that routing change. Likewise, keep the already tested Wave Editor and Electron clock integration as the baseline for this candidate.

## CI and Store

| Evidence | Status at handoff |
| --- | --- |
| [Candidate build-check](https://github.com/SwapticXaos/Xensonar/actions/runs/51220878626) | Unit tests, HTML parity, and Firefox smoke passed. Full browser E2E was running. |
| [Candidate Desktop and confined Snap](https://github.com/SwapticXaos/Xensonar/actions/runs/51220878668) | Windows passed by the last check. Read the current outcomes for Linux, macOS, Snap packaging, install/start, playback, and Wave Editor. |
| [Earlier Stable-grade reference](https://github.com/SwapticXaos/Xensonar/actions/runs/51219097287) | Source verification, packaging, strict install/start, playback and Wave Editor passed. This package predates the lifecycle patch. |
| [Verified edge publication](https://github.com/SwapticXaos/Xensonar/actions/runs/51219184240) | Snapcraft successfully uploaded the exact playhead baseline and released revision 4 to `latest/edge`. |
| [Reusable edge automation draft](https://github.com/SwapticXaos/Xensonar/pull/65) | Review it against the working Snapcraft 9 authentication path before adoption. |

The tested Snap artifact is `xensonar-snap-preview-amd64` from the exact Desktop run. Verify `snap-sha256.txt` and the run head and built revision in `snap-build-source.txt`. Playhead evidence comes from `tools/snap/snap-wave-editor-playhead.js`, which loads the production Wave Editor and measures its CSS position during real playback. Read the Wave Editor job log for P95 synchronization error, frame spacing, steps, stall duration, and output latency. The previous edge candidate measured 19.94 ms P95 phase error, 17.47 ms P95 frame interval, and 0 ms stalled movement in CI. The controlled CI test has yet to reproduce Stefan's initial report of desktop stutter.

For CI publishing, use the direct Snapcraft 9 command `snapcraft upload "$SNAP_FILE" --release=latest/edge` with the repository secret `SNAPCRAFT_STORE_CREDENTIALS` passed as an environment variable. The previous publishing action called removed `snapcraft login --with`. The existing secret is scoped to `latest/edge`. Verify the Store revision and channel from the successful upload before requesting a refresh.

## Next actions for Anti-Gravity

1. Fetch both branches. Check out `integration/snap-audio-lifecycle` and confirm the candidate code SHA and run IDs above. Inspect failed steps and logs before changing code or retrying any run.
2. Read the exact Snap artifact's install, audio, and Wave Editor results. Compare its playhead measurements against revision 4 and review any regression with the exact source and artifact provenance.
3. Use a CI-side transfer for the validated Stable-grade candidate if advancing to another Store channel. Follow the established Store authorization and approval path for that channel. Reuse an accepted Stable-grade Store revision for later promotion once practical playback and listing readiness are confirmed.
4. For the practical Ubuntu check, Stefan can refresh the already-published revision 4 with `sudo snap refresh xensonar --channel=latest/edge`. This checks the earlier playhead baseline. For lifecycle acceptance, use the verified revision that contains the lifecycle patch once it is available in the chosen Store channel.
5. Reconcile with the latest Main after reviewing the overlapping audio changes. Transfer the lifecycle fixes and their test in focused changes. Rebuild the tracked HTML, then verify the exact integrated SHA. The Stable-grade candidate and Main have separate histories, so confirm the current merge base with Git before combining them.
6. Finish the Store listing and confirm the release channel, installed revision, and App Center visibility after the authorized Stable promotion.

```bash
npm ci --prefix tools/slim
node tools/build.cjs
python3 tools/build.py --check
node --test tests/audio_preview_lifecycle.test.cjs \
  tests/desktop_preview_playhead_clock.test.cjs \
  tests/desktop_audible_clock_compat.test.cjs
tools/slim/node_modules/.bin/tsc --noEmit -p src/ts/tsconfig.json
./tools/run_tests.sh
```

## Release acceptance — 23 December 2026

- Candidate a8a6c0f8d5443ef350b9d46c5b2ed58e8f8e6524: build-check 51220878626 and Desktop/Snap 51220878668 completed successfully (all relevant jobs).
- Verified edge publication run 51230220350 created Store revision 5, with exact artifact provenance and checksum verified. Follow-up build-check 51230220351 passed.
- Stefan reports revision 5 playheads substantially improved and acceptable; typical playing, saving and other practical interactions appear normal. This is practical acceptance for first release, not evidence of weeks-long leak-free operation.
- Revision 5 was promoted to `latest/stable` and published publicly in Ubuntu App Center (searchable under `Digital Audio Workstation`, `Xenharmonic`, `Microtonal`, etc.).
- Store listing draft: `docs/SNAP_STORE_LISTING.md`.
- `integration/snap-audio-lifecycle` is reconciled into `main` together with `main`'s cross-room VisualClock, AudioSafety, and `__XenNotice` hardening, while retaining the stricter 6/6 audio preview lifecycle fixes and guarded automatic `latest/edge` Snap publishing from `main` in `.github/workflows/desktop.yml`.

## Ongoing release and listing goals

Ongoing technical verification and Stable release quality take priority over these optimizations. Do not perform premature architectural restructuring for delta optimization before actual delta measurements are available.

### 1. Efficient delta updates

Small code changes should ideally not require re-downloading the full ~300 MB Snap package.

- Continue using automated package transfer between GitHub Actions and the Snap Store.
- **Baseline measurement (23 December 2026, live Snap Store `v2/snaps/refresh` API via `tools/snap/measure-delta.sh 4 latest/stable`):**
  - Full Revision 5 package: `287,019,008` bytes (`273.72 MiB`).
  - Live `xdelta3` delta (Rev. 4 → Rev. 5): `9,460,176` bytes (`9.02 MiB`) — **3.3% of full size (96.7% saved)**.
- Re-measure after Revision 6 is published (`./tools/snap/measure-delta.sh 5 latest/edge`) to verify delta consistency across subsequent builds.
- If downloads ever become disproportionately large, investigate binary stability and packaging reproducibility first before considering structural changes.
- Avoid unnecessary rebuilds of already validated Store revisions; promote accepted revisions across channels rather than rebuilding.

### 2. Ubuntu App Center discoverability

Optimize Snap Store listing metadata so XenSonar is easy to find under relevant creative and microtonal terms:

- **Target search terms:** `Microtonal DAW`, `DAW`, `Digital Audio Workstation`, `Xenharmonic Music`, `Microtonal Synthesizer`, `Alternative Tuning`, `Just Intonation`, `EDO`, `Spectral Synthesis`, `Sound Design`, `Wave Editor`, `Sequencer`, `Electronic Music`, `Generative Music`, `Sound Art`.
- **Target categories:** `Music & Audio`, `Art & Design`.
- Manage Store listing metadata independently of software code releases.
- After the Stable release, empirically verify searchability and discoverability in the Ubuntu App Center.
