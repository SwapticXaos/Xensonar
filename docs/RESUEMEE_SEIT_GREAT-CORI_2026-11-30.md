# Was seit dem letzten Claude-Zweig passiert ist (Stand 30.11.2026)

Vergleich: `claude/great-cori-sdjwjo` (27.11., DRUM-FX-02, letzter Claude-Stand vor dieser Sitzung) gegen `main` @ `fe370e7`.
`great-cori` steckt vollständig in `main`. Danach kamen 18 Commits über PRs (Gemini-Phase), 185 Dateien unter `src/ styles/ tests/ tools/`,
+14 471 / −4 331 Zeilen. **Keine PATCH-/STATUS-Dokumente** in dieser Zeit (`docs/` unverändert).

## Nach Bereichen
| Bereich | Commits | Was | Einschätzung |
|---|---|---|---|
| Wave Editor | `0205c39`, `b608764`, `d1f180b`, `bc8d519`, `48d1076`, `e806d3d`, `fe370e7` | Icons, Scope/Snap, Grid-Profil-UI, Song-Parts per Ziehen tauschen/einfügen, Move-Insert, größere Undo-Historie, MP3-Import, Master-Recorder vereinheitlicht | größter Block (~6 500 Zeilen). Getestet: `song_parts_reorder` (Quelltextmuster), `master_recorder_unification`. Zwei Unit-Tests waren danach rot (repariert in BUILD-SYNC-01) |
| Audio/Hotpath | `7775e86`, `c136808` | Mixing Desk 02, Konstant-Leistungs-Panning, RFL-Kette nur einmal, Zero-Pitch-Schnellweg im Lane-Shift, rAF-Caching, Persistenz-Debounce | inhaltlich sauber, mit Tests (`balance_panner`, `lane_shift_fastpath`, `rfl_resident_dead_channel`) |
| Psy Lab | `47fd981` | einheitliche Module, 4 Bugfixes, Snap-Cleanup, Tempo-Konsolidierung | kleine Änderungen |
| Nodal / Emilia | `4186c8b`, `9c5e269` | „Nodal Sound Design“-Engine (+350 Zeilen im Synthesekern), Stereo-Emilia, Studio-UI | **keine neuen Tests**, nicht dokumentiert |
| Bedienung | `033a793`, `ed98e83`, `e040246`, `b608764` | Quickrack- und One-Shot-Griffe (Holz-Optik), Seitenleisten | nur Optik/Layout |
| Speicher / Technikschulden | `2f0a405`, `babbbd2` | verlustfreie PCM-Kompaktierung, Wellen 1–6: `src/post-oct/gaps` in Fachmodule aufgelöst, FFT/WAV/tanh/Worker vereinheitlicht, gemeinsame IDB-Öffnung, Caches begrenzt | großer Umbau (116 Dateien), mit Tests (`storage_memory_optimization`, `package_station_selective_and_modes`, `dsp_primitives`) |

## Was dabei schiefging (und hier behoben ist)
- `index.html` wurde ab dem 28.11. nicht mit `tools/build.py` gebaut (unverdichtet, eigene TS-Übersetzung) → `--check` rot. Behoben: BUILD-SYNC-01.
- Zwei Unit-Tests rot nach `fe370e7` → BUILD-SYNC-01.
- `dj_seek_nudge` (e2e) rot seit den Mixing-Desk-PRs (Knopfname geändert), nicht angepasst.

## Was nicht aus dieser Phase stammt (zur Einordnung)
- **RFL lokal ohne residenten Worklet** kam von GRAN-01 (`e4349e7`, Claude, 25.11., also vor `great-cori`) → RFL-FRAG-FILE-01.
- **Ball friert bei Keyboard-Hold + Mausziehen ein:** auf `great-cori` und `main` gleich, seit ROOM5-09 (11.11.) sichtbar → HOLD-GLISS-01.
