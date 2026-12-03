# STAB-01 · Stabilitäts- und Lastrunde 1 (Speicher, Lastspitzen, Abstürze)

Parent: `3cbd49b` (LOOP-TRIM-LIVE-01). Zonen: Wave-Editor-Kern (HEISS), Decoder (WARM), Forge-Autosave (WARM), Loop Editor (WARM).
Status: CODE_PRESENT, BROWSER_CHECKED mit gemessenem Prozess-Speicher (RSS des Renderer-Prozesses), nicht am Gerät.

## Messwerkzeuge (nur Test, nicht Teil der App)
- `tools/probes/stress_memory_probe.cjs`: echter Tab-Speicher (Renderer-RSS, enthält Audio-Puffer, die der JS-Heap nicht zeigt), JS-Heap nach GC, längste Hauptthread-Blockade, Wave-Editor mit langer Datei (`STEREO=1` für Stereo) und N Bearbeitungen.
- `tools/probes/import_alloc_probe.cjs`: welche großen PCM-Kopien ein Import anlegt (Aufrufstelle).
- `tools/probes/wave_edit_profile_probe.cjs`: CPU-Profil von Ganzdatei-Bearbeitungen.
- Vorhandene: `tools/audit/full_2026-11-13/room_cycle_memory.cjs` (8 Raumwechsel-Zyklen: Heap +0,25 MB/Zyklus, DOM/Listener konstant → kein Leck), `play_load.cjs` (Spielbetrieb: 0 lange Tasks).

## Befunde und Änderungen

| # | Befund (gemessen) | Änderung |
|---|---|---|
| 1 | **Loop Editor rendert bei jedem Edit** eine PCM-Kopie des Takes **und eine WAV-Datei**, auch beim reinen Trimmen; Session-Laden dekodiert jeden getrimmten Take komplett. | `LOOP-TRIM-LIGHT-01`: Trim = leichter Edit ohne PCM (Live-Stimme spielt ohnehin das Original mit Grenzen). PCM nur bei Bedarf: Stilletakte, laufende Vorschau, Speichern (WAV einmal). Wiederhergestellter Trim dekodiert nichts. |
| 2 | Wave Editor: ein Undo-Schritt speichert **alt und neu** (2× Dateigröße). 15 min Stereo: jede Ganzdatei-Bearbeitung wurde **stillschweigend abgelehnt** (636 MB > Undo-Budget 537 MB). | Ein Undo-Schritt hält **eine** Seite (Undo: vorher, Redo: nachher); die andere ist der aktuelle Stand und wird beim Anwenden kopiert. Halber Undo-Speicher, halbe Kopien pro Edit; Ganzdatei-Edits langer Dateien gehen wieder. Alte Speicherstände (beide Seiten) funktionieren weiter. |
| 3 | Undo-Budget automatisch bis 512 MiB, unabhängig vom Gerät. | Budget folgt `navigator.deviceMemory`: 64 MiB je GB (2 GB-Gerät: 128 MiB), max. 512 MiB. |
| 4 | Mono-Dokument: bei jedem Edit eine neue, volle Null-„Side“-Spur (+ deren Speicherkopie). | Eine geteilte, schreibgeschützte Null-Spur je Länge; Peak-Schleife für Mono ohne Side-Rechnung. |
| 5 | Forge-Autosave (alle paar Sekunden beim Arbeiten): liest **jedes Mal** den ganzen vorigen Stand zurück (~45 ms Block) und schreibt ihn als Backup neu (34 MB Body + Spektrum). | Automatisches Speichern rotiert das Backup höchstens alle 30 s; ausdrückliches Speichern (Seite verlassen, Flush) wie bisher jedes Mal. Assets des Backups bleiben vor dem Aufräumen geschützt. |
| 6 | **Kein Speicherlimit beim Import**: 15 min Stereo = 1,6 GB zusätzlich beim Import, 3,4 GB Tab beim Bearbeiten; längere Dateien laufen auf das Tab-Limit zu (Absturz „Aw, Snap“). | Speicherbudget im zentralen Decoder: 40 MiB dekodiert je GB Gerätespeicher (8 GB → 320 MiB ≈ 14 min Stereo / 28 min Mono). Vor dem Dekodieren (WAV-Header + Dateigröße; komprimiert über 320 kbit/s, nie zu streng) und danach geprüft. Klare Meldung statt Absturz. |
| 7 | Ladefehler beim Import erschienen nur im (meist eingeklappten) Diagnose-Status: „No audio imported“ ohne Grund. | Sichtbare Meldung oben im Import-Bereich (`role=alert`). |

## Messung vorher → nachher
- Loop Editor, reiner Trim: 1 PCM-Render + 1 WAV pro Pfeiltaste → **0**.
- Wave Editor 15 min Stereo, Ganzdatei-Bearbeitung: abgelehnt (Undo 0) → **ausgeführt**, 1 Undo-Schritt 318 MB statt 636 MB.
- Undo-Speicher einer Ganzdatei-Bearbeitung: 2× → **1×** Dateigröße (Unit-Test).
- Forge-Autosave: Lese-Block ~45 ms bei jedem automatischen Speichern → nur noch alle 30 s.
- Import 17 min Stereo: vorher Import mit ~2 GB Spitze (bei 20 min Stereo → Tab-Limit) → **vor dem Dekodieren abgelehnt**, sichtbare Meldung, Seite läuft weiter.

## Tests
- Grün (Probe-Build): Unit-Suite 184/184; e2e `mask_undo`, `persist_offthread_restore`, `session_persistence`, `storage_persistence`, `song_parts_strip`, `forge_room_switch_budget`, `mtw03_wave_pitch_time`, `wave_repair`, `wave_fx_palette`, `wave_golden_fx`, `wave_loop_live`, `wave_loop_button`, `wave_spectral_paint`, `wave_spectral_paint_long`, `wave_spectral_fx`, `wave_keys_after_click`, `wave_chain_visible`, `loop_seam_live`, `loop_trim_light`, `loop_edit_live_smooth`, `loop_trim_live_worklet`, `looprec_bars`, `audio_memory_budget`.
- Neu: `tests/wave_history_one_side.test.cjs` (Unit, in `GREEN_NODE_TESTS.txt`): Undo/Redo aller Schrittarten exakt, auch über Speichern/Wiederherstellen, alte Schritte mit beiden Seiten.
- Neu: `tests/e2e/loop_trim_light.cjs`, `tests/e2e/audio_memory_budget.cjs`.
- Erweitert: `tests/storage_memory_optimization.test.cjs` (Autosave ohne Rotation innerhalb 30 s, Backup-Assets geschützt, ausdrückliches Speichern rotiert).

## Offen (nächste Runde)
- Ganzdatei-Bearbeitungen langer Dateien blockieren den Hauptthread weiterhin (4 min Mono ~0,3–0,7 s, 15 min Stereo ~1,8 s): Operation, Kopien und Peak-Neuberechnung laufen im Hauptthread. Nächster Schritt: Kernoperationen in den vorhandenen Wave-Worker oder in Häppchen.
- Import hält das dekodierte Audio mehrfach (AudioBuffer, L/R/Mono/Side, Speicherkopie): Spitze ~5× der dekodierten Größe. Kopien reduzieren würde das Budget aus #6 lockern.
- `tests/e2e/song_parts_edit.cjs` ist rot, **schon auf dem Parent** `3cbd49b` (nicht durch diese Runde): nach Import + Song-Analyse + Neuladen erscheint der Power-Knopf nicht innerhalb von 30 s (keine Seitenfehler, kein Absturz; ein einfaches Neuladen geht). Nächste Runde untersuchen.
- `navigator.deviceMemory` fehlt in Firefox/Safari: dort gilt 8 GB als Annahme.
