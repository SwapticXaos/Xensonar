# XenSonar

An experimental, offline-capable musical instrument for the browser, with microtonal support and freedom in tuning and timing.

## Read the code

[Follow a sound from SpectralForge to Root Follow](docs/READING_THE_CODE.md). The walkthrough starts with a button you can try, traces the WAV and its timing metadata, and links to the code that stores the result. It also covers tuning, tempo changes and repeating a held gesture.

For a small working example, open the [material adapter](src/audio/materialPackage.js) alongside its [tests](tests/material_package.test.cjs). Run them with `node --test tests/material_package.test.cjs`.

## Build and run

- `index.html`: the complete app. This single file is published to GitHub Pages / Netlify or opened directly in a browser. It is built from `src/` using `python3 tools/build.py` (also works offline with Node 22; optional `npm ci --prefix tools/slim` for additional esbuild minification; `--diag` builds `dist/XenSonar_DIAG.html` with diagnostics).
- `source-manifest.json`, `src/`, `styles/`: the app's source files, organized according to the October source tree; `src/post-oct/` contains additions made since then.
- `XENSONAR.md` and `docs/`: working conventions, philosophy, architecture, and the hot/cold contract.
- `evidence/`: verification reports from earlier revisions.

## Versions

Each version is available in its own `version/...` branch (selectable from the branch menu at the top left on GitHub).

| Branch | Description |
|---|---|
| `version/xensonar-3.1.6-maerz` | Older source snapshot (March 2026) |
| `version/w31-milestone` | W31 milestone |
| `version/w31-af01-ml01-kh04` | W31 with AF01/ML01/KH04 |
| `version/dub-echo-03-racklive-01` | Dub Echo + protected Drum Rack controls |
| `version/liveguard02` | Adds a slider gate for the Live Room controls |
| `version/dub-echo-04` | Echo with Time Warp, N in M, and Enter transfer |
| `version/livepath-01` | Streamlined live path: session backup, drone automation, XNC opt-in |
| `version/livepath-02` | No longer rebuilds the app on every beat |
| `version/pkg-boot-tdz-01` | Package import: fixed startup error after restoring |
| `version/bass-drag-01` | Bass controls in the live path |
| `version/thunder-hpp01e-noteclip04` | November 11 snapshot (Forge entry, listening modes, Melodic Loop copy/paste) |

The `claude/...` branches are working snapshots from individual sessions. The latest status for each is documented in `docs/` (`STATUS_...`, `PATCH_...`, `AUDIT_...`).

Branch `reference/ts-400.2`: historical TypeScript/React source tree (September), read-only; origin map: `docs/TS_ORIGIN_MAP.json`.

Branch `reference/waypoints`: historical runtimes from October 26 through W31 for provenance analysis. Provenance map: `docs/provenance/PROVENANCE.md`.

Branch `gpt-dub02`: parallel DUB02 echo implementation from the GPT phase, awaiting integration.

## License

XenSonar is open source under the **GNU Affero General Public License v3** (`LICENSE.md`, SPDX `AGPL-3.0-only`).
The desktop version (`native/desktop/`) uses JUCE under the same license.
