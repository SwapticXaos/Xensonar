# STAB-02 — Lastspitzen entzerren (Wave Editor, Autosave, Song-Analyse, Import)

Zweite Stabilisierungsrunde nach STAB-01. Ziel: keine langen Blockaden des Hauptthreads bei langen Dateien, kein
unkontrolliertes Anwachsen des Speichers.

## Messwerkzeuge
- `tools/probes/wave_edit_block_probe.cjs`: längste Hauptthread-Tasks (PerformanceObserver `longtask`) während
  Ganzdatei-Bearbeitungen im Wave Editor (`minutes`, `stereo`, Op-Liste).
- `tools/probes/stress_memory_probe.cjs`: meldet jetzt zusätzlich die RSS-Spitze während des Imports.

## Änderungen

| # | Befund | Änderung |
|---|---|---|
| 1 | `tests/e2e/song_parts_edit.cjs` rot (schon vor STAB-01): nach dem Neuladen kein Power-Knopf. | Kein App-Fehler. Die App öffnet bewusst den zuletzt benutzten Raum (`xensonar.ui.active-room.v1`), und der Power-Knopf gibt es nur im Live Room. Der Test wechselt jetzt zuerst in den Live Room. |
| 2 | Ganzdatei-Bearbeitungen (Gain, Normalize, Fades, Reverse, Invert, DC, Stumm) blockierten den Hauptthread für die ganze Datei: 4 min Mono bis 420 ms, 15 min Stereo bis 2,5 s. | Die Bereichs-Ops sind **ein Generator** (`rangeSteps`). `edit()` lässt ihn in einem Zug laufen, `editSteps()` gibt ihn dem Editor, der zwischen den Scheiben (~8 ms) die Seite freigibt. Für beide Wege gilt dieselbe Implementierung, die Ergebnisse sind bitgleich mit dem alten Kernel (Unit-Test mit Referenz). Typ und Kurve werden einmal pro Operation aufgelöst, nicht pro Sample. Das Gleiche gilt für `materialize` (Mono/Side, Vorschau) als `materializeSteps`. Während eine solche Bearbeitung läuft, warten weitere Edits in Reihenfolge, und ein ruhiger Editor startet sofort wie bisher. Hat sich das Audio unterdessen geändert, wird das Ergebnis verworfen (mit Statusmeldung). |
| 3 | Ein Ganzdatei-Undo-Schritt kopierte die alte Datei, und die neue Seite wurde kopiert und sofort wieder verworfen. | Die Undo-Seite einer Ganzdatei-Bearbeitung **ist** der alte Kanal (Samples sind read-only), sie wird nicht kopiert. `after` wird nicht mehr angelegt. Undo/Redo übernehmen ganze Kanäle direkt. Teilbereiche behalten ihre kleine eigene Kopie. |
| 4 | 1,6 s nach jedem Edit startet die Song-Teile-Analyse, und ihr Vorlauf (Dezimierung der ganzen Datei) lief synchron (bis ~200 ms). | Die Dezimierung läuft in Scheiben (`__xenDecimateSliced`, bitgleich mit `decimate`), dann übernimmt wie bisher der Worker. |
| 5 | Der Material-Intake-Autosave prüfte vor dem Speichern die ganze Datei auf ableitbare Kanäle (`sameDerivedStereo`: 300 ms bei 15 min Stereo). | Die Prüfung ist ein Generator: Der Autosave nutzt `compactForStorageAsync` (in Scheiben), alle anderen Aufrufer wie bisher `compactForStorage`. Kanäle, die der Wave-Core selbst abgeleitet hat, sind per Identität registriert, ein positives Ergebnis wird gemerkt. Dieselbe Audio wird nicht noch einmal komplett geprüft. |
| 6 | Neue Gefahr durch #2: Der Edit blockiert nicht mehr, deshalb feuerte der Autosave (550 ms) mitten im nächsten Edit. Mehrere Kopien des ganzen Assets (bei 15 min Stereo mit Undo-Historie je ~950 MB) lagen gleichzeitig im Speicher: **6–8,6 GB RSS**. | Der Autosave wartet, solange ein Edit gerechnet wird (`__XenWaveUIW01.anyEditing()`) oder solange das vorige Speichern desselben Workspaces noch schreibt. Es gibt höchstens eine Speicher-Kopie gleichzeitig. |
| 7 | Import: Die dekodierten Kanäle wurden zusätzlich in neue Arrays kopiert. | Links/Rechts (bzw. Mono) **sind** die Kanäle des dekodierten AudioBuffers. Mono/Side werden wie bisher berechnet. |

## Messwerte (Chromium headless, 48 kHz)

| Fall | vorher | nachher |
|---|---|---|
| 4 min Mono: längster Block bei Reverse / Normalize / Fade / Undo / Redo | 223 / 323 / 417 / 120 / 122 ms | kein Task > 50 ms (auch nicht danach: Autosave, Song-Analyse) |
| 15 min Stereo: längster Block je Edit | bis 2,5 s | 75–120 ms (Rest: GC-Markierung, Layout) |
| 15 min Stereo: Dauer eines Edits | 2,0–2,5 s | 0,9–1,4 s |
| 15 min Stereo: RSS nach 6 Edits | 3,36 GB | 3,08 GB (nach 6 Undos 2,76 GB) |
| 15 min Stereo: RSS-Spitze beim Import | 2,38 GB | 2,36 GB |

Zu #7: Die Spitze beim Import kommt kaum von den Kanal-Kopien. Nach dem Import bleiben ~10 Kanal-Größen RSS, das Asset
braucht 4. Der Rest liegt vermutlich im Schreibweg nach IndexedDB (Kopie für den Put-Worker plus Serialisierung im Worker)
und in Speicher, den der Allocator nach der Freigabe nicht sofort zurückgibt. Das Decode-Budget aus STAB-01 bleibt
deshalb **unverändert**. Eine Lockerung ist durch die Messung nicht gedeckt.

## Tests
- Neu: `tests/wave_sliced_edit.test.cjs`. Er prüft:
  - Bitgleichheit mit dem alten Kernel: alle Bereichs-Ops und Kurven, ganze Datei, Bereich und Einzelkanal.
  - Der geschnittene Weg ist gleich dem direkten, und `materializeSteps` ist gleich `materialize`.
  - Undo verweist auf den alten Kanal statt ihn zu kopieren; Undo/Redo stellen exakt wieder her.
  - Kompaktierung in Scheiben ist gleich der direkten.
- Angepasst: `tests/e2e/song_parts_edit.cjs` (Live Room vor Power).

## Was dauerhaft gespeichert wird (gemessen, `tools/probes/idb_songs_probe.cjs`)
Als Absturzsicherung liegt immer genau **ein** Song in IndexedDB: die aktuelle Quelle der Material Forge
(`spectral-forge-material-intake-v1`). Nach Wave-Bearbeitungen enthält sie das Original und die Undo-Historie (im Rahmen
des Undo-Budgets). Lädt man einen neuen Song, wird der alte gelöscht. Der Experiment-Autosave
(`workspace:autosave-v1`, ~42 MB) enthält die Spektral-Malfläche, nicht den Song. Gemessener Ablauf: Song A importiert,
3 Edits, Song B importiert, 2 Edits. Danach gibt es jeweils nur einen Song-Datensatz, A ist nach dem Import von B weg.

## Undo-Schritte einstellbar (UNDO-STEPS-01)
Rechtsklick auf **Undo** oder **Redo** im Wave Editor öffnet das Menü „Undo steps“:
- Es zeigt den aktuellen Stand (Undo- und Redo-Schritte, belegter Speicher, Speichergrenze).
- Zur Wahl stehen **Auto** (bis 64, durch das Speicherbudget begrenzt) und feste Stufen **1, 2, 3, 5, 10, 20, 40**.
- Die Wahl kürzt die Historie sofort auf die neuesten Schritte (Redo: die nächsten) und wird gemerkt
  (`localStorage xensonar.wave.undo-steps.v1`). Sie gilt für jeden geladenen Song und für alle weiteren Edits.
- Weniger Schritte bedeuten weniger Arbeitsspeicher und eine kleinere Absturzsicherung des Songs.

Die Tooltips beider Knöpfe nennen den Rechtsklick. Der Listener sitzt auf der Knopf-Gruppe, weil ein deaktivierter Knopf
(Redo meistens) selbst keine Mausereignisse bekommt. Core: `limitHistory(doc, steps)`.
Tests: `tests/wave_sliced_edit.test.cjs` (Test 5), `tests/e2e/wave_undo_steps.cjs`.

## Offen
- Speichern eines langen bearbeiteten Songs ist teuer (15 min Stereo mit Original + Undo ~950 MB pro Speichern, eine Kopie
  für den Put-Worker). Das ist der Preis für Undo nach einem Absturz; mit weniger Undo-Schritten (Rechtsklick) wird es kleiner. Speichern in Teilen oder als Blob würde die
  Worker-Kopie sparen.
- Nicht geprüft: ob mehrere Forge-Arbeitsplätze (verschiedene `persistenceKey`) je einen eigenen Song halten können.
