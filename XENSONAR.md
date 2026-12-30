# XenSonar — Projekt- & Architekturübersicht

XenSonar ist ein offlinefähiges, mikrotonales und rhythmisch freies Musikinstrument sowie ein Audio-/Spektral-Labor im Browser (12-EDO und 4/4 sind Optionen, keine Grenze).

## Build & Deployment
- **Auslieferung:** `index.html` im Repo-Root (direkt auf `main`, statisch deploybar auf GitHub Pages / Netlify / lokal im Browser).
- **Bauen:** `python3 tools/build.py` assembliert `index.html` aus `source-manifest.json`, `src/**` und `styles/**`.
  - Voraussetzung ist das festgelegte `esbuild` (`npm ci --prefix tools/slim`): Es bündelt die TypeScript-Module und verdichtet die Seite (Namen bleiben erhalten). Ohne `esbuild` bricht der Build mit dieser Anweisung ab und lässt `index.html` unverändert.
  - Prüf- und Sonder-Builds: `--check` (Vergleich mit `index.html`), `--diag` (Diagnose-Layer), `--probe` (Test-Build unter `dist/`), `--plain` (unkompaktiert).
- **XenPolar-Port:** `src/post-oct/035-xen-room-xenpolar.js` wird aus `tools/variante/` über `node tools/port_variante.cjs` erzeugt.

## Kernmodule (Wave Editor, Spectral Paint, Donor & Harmonie)
- **`src/post-oct/015d-xen-wave-spaint-core-w01.js`** — DOM-freier DSP-Kern (identisch im Web Worker und in Node-Tests):
  - STFT-Phase-Warp & Painterly-Engine (Fast Griffin-Lim).
  - **Carrier-Skelett (`skeleton`)**: Transform-to-Carrier-Salienz + GCD-Oktavschutz, persistente Stimmen-IDs (`vid`), Glissando-/Split-/Portamento-Verfolgung.
  - **Forge-Donor-Transport (`prepDonor`, `applyDonors`, `synthDonorVoice`)**: Peak-Locked-Phase-Vocoder pro Carrier-Stimme nach dem Prinzip von Spectral Forge *Sound Material · Motion 2 / Klanggestalt* — polyphon, gegenläufig glissando-fähig, elastische Attack→Sustain→Release-Artikulation, echte Formantbewahrung (*Formants stay* / *Recipe moves*) sowie *Keep donor root* als Sample-Variation.
  - **[Harmonie- und Rastertransformation](docs/WAVE_LIVE_GRID.md)** (`retuneFields`, `retuneRange`) mit phasenbasierter Tonhöhenschätzung, drei Korrekturverläufen, Formanterhalt, Trennung von Ton- und Geräuschanteilen, Skalenabbildung, Akkordspreizung und vierter Stimme. Die Vorschau zeigt Tonhöhen in Hertz und Cent und erlaubt den direkten Vergleich mit dem Original.
- **`src/post-oct/015d-xen-wave-spaint-w01.js`** & **`src/post-oct/015d-xen-wave-ui-w01.js`** — Interaktive Spektral-Werkzeuge, Donor-Library-Brücke, Offline-FX-Pinsel und Live-Room-Grid-Anbindung.
- **`src/forge/**`** — Spectral Forge, Sound Material · Motion 1/2, Klanggestalt, Dual Donor Assembly und Donor-Library-Anbindung.
- **`src/post-oct/038-xen-grid-modes.js`** — Live-Room-Raster (`__XenLiveGrid`: Tuning, Modus, Mute-Pattern, manuelle Step-Offsets).
- **`src/post-oct/040-xen-second-pointer.js`** — Versuch (standardmäßig aus): zweiter Zeiger für den Root Follow Loop (`__XenSecondPointer`), damit Maus und Tasten frei bleiben.
- **`src/post-oct/015b-xen-wave-analysis.js`** — Offline-Audioanalyse (BPM, Grundton in Hz, Stimmungssystem, Skala, Abschnitte) sowie Carrier-Extraktion.

## Tests
- Gezielte Unit-Tests via `node --test tests/<datei>.test.cjs` (z. B. `spectral_paint_core.test.cjs`, `fx_brush_and_elastic_donor.test.cjs`, `donor_library_coupling.test.cjs`, `save_undo_mask_integrity.test.cjs`, `ux_playhead_donor_grid_automation.test.cjs`).
- Vollständige Suiten: `./tools/run_tests.sh` und `./tools/run_e2e.sh`.
- **Wichtigste Referenz:** `r20-p2/` im Read-only-Branch `reference/ts-400.2` (TypeScript-Stand R20 P2 + Forge Donor F3, wiederhergestellt 2026-10-05; letzter Quellstand vor dem Bruch auf reines HTML-Patchen).
  - **Bei Architektur-, Native-, Engine- oder Portierungsfragen immer zuerst dort prüfen** (u. a. C11-Kernel `r20-p2/tools/realtime-p0/native-p0/genesis-kernel/` und WASM-Bridge `r20-p2/tools/browser-implant/`). Die spätere Selective-X-Stufe fehlt darin.
- `docs/TS_ORIGIN_MAP.json` ordnet Quelldateien den TS-Vorlagen in `r20-p2/` zu (`"earlier": true` = alte Spur aus dem 400.2-Lauf).
- Ältere Referenz: 400.2 (Sept. 2026) im Wurzelverzeichnis desselben Branchs; darauf bezieht sich `docs/PLAN_NATIVE-PATH-01_2026-12-07.md`.
