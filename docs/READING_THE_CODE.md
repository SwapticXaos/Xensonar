# Follow a sound through XenSonar

Start in **II Material Forge → SpectralForge**. Import a short recording, choose **Apply Audio (Workbench)**, then **Spectral Synthesis**. Wait for the import to settle. Set one bar, four beats and 120 BPM. Choose **Use as Root Follow Loop** on the workbench. Return to **I Live Room**, enable audio, open the Root Follow manager and choose **Preview**.

The workbench sends the figure as heard through the selected synthesis mode. The similar control on the intake panel can send a selected part of the recording instead. To follow the workbench path, search for `data-f318-export-target` and the value `root`.

## What did the button save?

1. [Forge transport](../src/factories/ForgeTransportRack.js) exposes the destination. Follow the callback to [composition and preview](../src/forge/editor/07_composition_and_preview_ui.js). Search for `handleSendCurrentPreviewToXensonar`, then `exportMeta`. This is where the rendered Blob meets the name, tempo, span and optional pitch reference.
2. [Material package](../src/audio/materialPackage.js) creates a portable record. A two-second file can have a shorter selection. The intended loop span can differ from both. The package keeps all three. An unknown root stays null.
3. In the same file, follow `registerExternalMaterialPackage`. It validates the package, creates a live entry with a browser URL, applies the library tempo policy and replaces any existing entry with the same ID.
4. [Library storage](../src/audio/01_voice_and_rfl_ownership.js) queues writes per ID. Search for `__materialQueueWrite` and `async function KT`. The catalog can show the entry while IndexedDB is still writing it. For callers that require confirmation, compare `__registerDurableMaterial`.
5. Back in the [send handler](../src/forge/editor/07_composition_and_preview_ui.js), `rootFollowBankMembership` requests activation by entry ID. Checking a bank label alone cannot establish that the audio survived a reload. Compare the stored Blob to the exported WAV for the same edit.

**One useful debugging question** is whether the tempo changed before rendering or during registration. At four beats per bar, 120 BPM gives two seconds per bar. Compare `exportMeta.bpm`, `pkg.timing.bpm` and `entry.bpm`. The library currently assigns its reference tempo of 108 BPM to ordinary loops, including the rendered Forge route. That can leave a two-second clip labelled 108 BPM. This source cleanup preserves that behavior so a policy change can be reviewed separately.

## Names used by older callers

These are bindings to the functions in [materialPackage.js](../src/audio/materialPackage.js). There is one implementation of each operation.

| Search for | Function | Responsibility |
| --- | --- | --- |
| `Yd` | `createMaterialPackageFromExport` | Package audio, timing, pitch and rendering details |
| `n0e` | `validateMaterialPackage` | Collect validation errors before publication |
| `r0e` | `createMaterialManifest` | Replace embedded audio with a file reference for export |
| `a0e` | `packageToMaterialEntry` | Create the live record and object URL |
| `uV` | `normalizeMaterialMetadata` | Apply the library tempo policy |
| `UT` | `normalizeMaterialEntry` | Preserve entry identity and audio handles |
| `bu` | `registerExternalMaterialPackage` | Publish to the catalog and start persistence |

## Three more ways into the instrument

| Musical question | Start reading | Check the behavior |
| --- | --- | --- |
| How can a held key keep repeating? | [Hold controller](../src/audio/hold_resident.js), follow `session`, `capture` and `stop` | [Resident processor](../tests/hold_resident_processor.cjs) |
| What happens between two tempos? | [Live tempo map](../src/rhythm/liveTempoMap.js) and [scheduler](../src/rhythm/04_workspace_and_transport.js), search for `__xenLiveTempoTick` | [Tempo map](../tests/live_tempo_map.test.cjs) |
| What happens when the source has no known tuning? | [Forge export](../src/forge/editor/09_workflow_controls.js), search for `__forgeMaterialRootHz` | [Root Follow pitch identity](../tests/rfl_pitch_identity.test.cjs) |

## Editing the active source

[The manifest](../source-manifest.json) orders source fragments in a shared scope. Some files begin or end inside a larger expression. Check adjacent fragments before moving code. [The build script](../tools/build.py) produces the standalone HTML. Edit the sources and rebuild the HTML from the repository root.

```sh
npm ci --prefix tools/slim
node --test tests/material_package.test.cjs
python3 tools/build.py
python3 tools/build.py --check
./tools/run_tests.sh
```

For debugging, `python3 tools/build.py --plain` also produces a readable build in `dist/`. The production build uses the pinned compactor. A fallback build without these dependencies can produce different bytes.

## Recovering names from the historical sources

The September reference includes [materialAdapter.ts](https://github.com/SwapticXaos/Xensonar/blob/d0af6fb35060deb4243ef86b5755cac974c6151a/src/features/l3lab/materialAdapter.ts) and [materialLibrary.ts](https://github.com/SwapticXaos/Xensonar/blob/d0af6fb35060deb4243ef86b5755cac974c6151a/src/features/l3lab/materialLibrary.ts). They explain names and responsibilities. The current adapter also carries newer fields such as audio identity and routing metadata. Replacing it wholesale would risk losing them.

The [origin map](TS_ORIGIN_MAP.json) pairs files using shared string literals. Those matches are leads, not proof of equivalent behavior. The [historical provenance report](provenance/PROVENANCE.md) explains the gaps in the build history. For the next extraction, compare the inputs, outputs and side effects on the active branch, add a small executable example and keep behavior changes in a separate commit.
