# XenSonar

An experimental, offline-capable microtonal synthesizer, spectral sound studio, and live-performance instrument running entirely in the browser (plus an optional JUCE desktop shell in `native/desktop/`).

XenSonar is built around **free tuning** (microtonal grids, EDO, Just Intonation, Scala, fretless gestures) and **free time** (non-12-EDO ratios, polymetric bars, sample-accurate offline synthesis, and live audio/MIDI control).

---

## Quick Start

Requires **Node.js 20+** (Node 22 recommended).

```bash
# 1. Install dependencies (esbuild + express)
npm install

# 2. Build the self-contained offline index.html from src/ + styles/
npm run build

# 3. Start the local development server on http://localhost:3000
npm start
```

You can also open the generated `index.html` directly in a browser (offline, including `file://` support).

### Useful Commands

| Command | Purpose |
| --- | --- |
| `npm run build` | Assemble and minify `index.html` from `source-manifest.json` and syntax-check build scripts |
| `npm run build:check` | Verify that `index.html` is byte-identical to a fresh build from `src/` + `styles/` |
| `npm run build:diag` | Emit diagnostic build at `dist/XenSonar_DIAG.html` |
| `npm run lint` | Syntax-check `server.js` and `tools/build.cjs` |
| `node --test tests/room_scope_integrity.test.cjs` | Run lexical-scope, observer-guard, and storage-resilience checks |
| `node --test tests/forge_rich_transfer.test.cjs tests/wave_mod_and_rich_transfer.test.cjs` | Run Rich Transfer & Wave Editor DSP tests |

---

## Architecture at a Glance

### Single-File Offline Delivery, Modular Source Tree

- **`source-manifest.json`** defines the exact concatenation order for every CSS layer (`styles/`) and JS/TS section (`src/`).
- **`tools/build.cjs`** (parity with `tools/build.py`) compiles TypeScript modules via `esbuild 0.25.10`, stitches all sections into `src/index.template.html`, and compacts the final bundle via `tools/minify.cjs`.
- **Zero-cost readability**: Because `tools/minify.cjs` minifies the final output, clean formatting, JSDoc comments, and descriptive structure in `src/` add **zero runtime overhead and zero bytes** to the shipped `index.html`.
- **Lazy Room & Engine Chunks**: Heavy rooms and offline DSP engines are embedded as inert `<script type="application/x-xensonar-room">` / `<script type="application/x-xensonar-function">` payloads and parsed only when the user enters that room or triggers that engine.

### The Five Rooms

| Room | Role | Key Entry Points |
| --- | --- | --- |
| **I · Live Room** | Real-time microtonal playfield, Wave Starter, Keyboard, Particles, Drone, Drums/Bass, Root Follow Loop, Master Recording | `src/01_app_runtime.js`, `src/audio/`, `src/rhythm/`, `src/runtime/` |
| **II · Material Forge** | Offline sound design & composition: **SpectralForge** (paintable carrier canvas, listening modes, **Donor Workshop**, **Rich Transfer**, **Dual Donor**), **Melodic Loop**, and **Wave Editor** | `src/rooms/lab.js`, `src/rooms/03_lab_donor_workshop_panels.js`, `src/rooms/04_lab_dual_donor_workbench.js`, `src/rooms/05_lab_donor_workshop_dialog.js`, `src/forge/`, `src/rooms/canonical.js`, `src/post-oct/015d-xen-wave-*.js` |
| **III · Nodal Center** | Coupled modal physical-modeling synthesizer & sound designer | `src/rooms/nodal.js`, `src/nodal/` |
| **IV · Psy Lab** | Experimental spatial & visual synthesis lab | `src/post-oct/034-xen-room-psylab.js` |
| **V · Multitrack** | Multi-lane arrangement, stems, loudness/WAV/FLAC delivery | `src/post-oct/032-xen-room-multitrack.js` |

### Key Documentation

- **[CONTRIBUTING.md](CONTRIBUTING.md)** — Onboarding guide, module layout, lexical scope rules, legacy symbol glossary ("Rosetta Stone"), and PR checklist.
- **[Follow a sound through XenSonar](docs/READING_THE_CODE.md)** — Trace a Forge render into the material library and Root Follow Loop.
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — System architecture, audio lifecycle, offline DSP pipelines, and persistence ownership.
- **[docs/HOT_COLD_CONTRACT.md](docs/HOT_COLD_CONTRACT.md)** — The 4-zone performance contract (**Hot Audio**, **Hot Control**, **Warm UI**, **Cold Offline**) that keeps live playback glitch-free.
- **`XENSONAR.md`** — Project philosophy and working conventions.
- **`evidence/`** — Verification reports and historical benchmarks.

---

## Historical Version Branches

Named milestone snapshots live on `version/...` branches in Git:

| Branch / Tag | Milestone |
| --- | --- |
| `version/xensonar-3.1.6-maerz` | Legacy source tree snapshot (March 2026) |
| `version/w31-milestone` | W31 milestone |
| `version/w31-af01-ml01-kh04` | W31 with AF01 / ML01 / KH04 |
| `version/dub-echo-03-racklive-01` | Dub Echo + guarded Drum Rack controls |
| `version/liveguard02` | Added slider gate for Main Room controls |
| `version/dub-echo-04` | Echo with Time Warp, N-in-M, Enter capture |
| `version/livepath-01` | Live path offloaded: session save, Drone automation, XNC opt-in |
| `version/livepath-02` | Eliminated per-hit React re-renders |
| `version/pkg-boot-tdz-01` | Package import: fixed post-restore boot TDZ error |
| `version/bass-drag-01` | Bass controls on live path |
| `version/thunder-hpp01e-noteclip04` | Forge entry settle, listening modes, Melodic Loop copy/paste |

Additional reference branches:
- `reference/ts-400.2` — Historical TypeScript/React source trees (read-only). **Primary reference: `r20-p2/`** (R20 P2 + Forge Donor F3, recovered 2026-10-05). The older 400.2 tree stays at the root. `docs/TS_ORIGIN_MAP.json` maps current sources to `r20-p2/`.
- `reference/waypoints` — Historical runtimes for provenance analysis (`docs/provenance/PROVENANCE.md`).

---

## License

XenSonar is open source under the **GNU Affero General Public License v3** (`LICENSE.md`, SPDX `AGPL-3.0-only`).
The native desktop wrapper (`native/desktop/`) uses JUCE under the same license.
