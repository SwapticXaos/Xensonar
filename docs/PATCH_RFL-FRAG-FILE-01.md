# RFL-FRAG-FILE-01 · Root Follow Loop spielt wieder über den residenten Worklet (auch als lokale Datei)

Parent: `ac725ba` (BUILD-SYNC-01). Rollback: `ac725ba`.
Zone: **WARM** (Vorbereitung im Worker beim Laden des Loops); Wirkung auf den **HEISSEN** Pfad: wieder residenter Worklet statt Haupt-Thread-Grains.
Daten-Owner: unverändert. Status: CODE_PRESENT, UNIT_VERIFIED, BROWSER_CHECKED (Chromium headless, `file://`). **Nicht gehört.**

## Befund
- Die Browser-Tests `rfl_resident_clock_live` und `live_tempo_rfl` waren seit dem 25.11. rot („der resident-Worklet-Pfad wird nicht mehr gewählt“, `BRANCH_AUDIT_2026-11-27.md`).
- Bisect (`git rev-list --first-parent da04af3..fe370e7`, Probe `rflTap`, je 8 s): erster schlechter Commit **`e4349e7` GRAN-01**. Er macht das Fragment-Profil (`qualityMode:"fragment"`, 120-ms-Körner, 8-ms-Schritt) zum Standard in jedem Browser (vorher nur in Electron).
- Der Fragment-Modus braucht einen Vorbereitungs-Worker (`dne`, `src/audio/rfl/02_fragment_preparation.js`). Er wurde als **Modul-Worker aus einer Blob-URL** erzeugt. Chromium lehnt das auf `file://` ab (undurchsichtiger Ursprung; über http geht es): Zustand `fault`, Grund `fragment-worker-error`. Gemessen isoliert: Modul + Blob auf `file://` → Fehler, klassisch → ok; über http beide ok.
- Folge: Wer XenSonar als Datei öffnet (offline, so ausgeliefert), bekam den Root Follow Loop still über den alten Haupt-Thread-Granular-Weg: **≈ 4 700 Abspielknoten in 10 s, 2 406 Graph-Operationen/s**. Genau diese Graph-Last nennt VOICE-HOST-01 als Ursache von veralteter Worklet-Uhr und Knistern. Über https (Netlify) war der Weg vermutlich nicht betroffen.

## Änderung
- `src/audio/rfl/02_fragment_preparation.js`: Worker-Quelle beginnt mit `"use strict";` (ein Modul war implizit strikt); die nirgends importierte Zeile `export{ G as rawFragmentTransfers }` entfällt.
- `src/runtime/instrument/05_timing_and_admission.js`: `new Worker(r,{type:"module"})` → `new Worker(r)` (klassischer Worker).
- Experiment zur Abgrenzung (nicht ausgeliefert): gleiche Kornwerte, aber `qualityMode:"base"` → residenter Pfad aktiv. Die Ursache liegt also nur im Fragment-Worker, nicht im Profil.

## Messung (Chromium headless, `file://`, Probe-Build, 60 s, `?xenVoiceHost=0` als Graph-Stress)
| | vorher | nachher |
|---|---|---|
| residenter RFL-Worklet spielt | nein | ja |
| Graph-Operationen/s | 2 406 | 63 |
| Klicks Bus / Resident / Master | 0 / – / – | 0 / 0 / 0 |
| `rfl_resident_clock_live` | rot | grün |
| `live_tempo_rfl` | rot | grün (17 Klicks auf dem gleitenden Schlag, max. 0,014 Schlag, kein Neustart) |

## Tests
- Neu: `tests/rfl_fragment_worker_classic.cjs` führt die echte Worker-Quelle als klassisches Skript aus und lässt eine Schnittkarte rechnen; auf dem Parent rot (Modul-Syntax), jetzt grün. In `GREEN_NODE_TESTS.txt`.
- Grün: `meta_copy_root_follow`, `dj_persist`, `long_bars_play_save`, `resident_hit_alignment`, `live_tempo_material`, `room_seams`.
- `dj_seek_nudge` rot, **auch auf dem Parent** (Knopf „Root · Bass · Drums“ im Mixing Desk heißt seit den PRs vom 28.11. anders). Nicht Teil dieses Patches.

## Offen / bitte anhören
- **Klangänderung für lokale Starts:** Seit GRAN-01 klang der Root Follow Loop lokal über die Haupt-Thread-Grains mit dem Fragment-Profil. Jetzt spielt der residente Worklet dieses Profil. GRAN-01 wurde vermutlich in genau dieser lokalen Fassung beurteilt. Bitte einmal mit eigenem Material anhören.
- Firefox/Safari: nicht geprüft.
