# Architektur- und Quelldurchgang

## Form der Anwendung

XenSonar wird als **eine vollständige, offline nutzbare `index.html`** ausgeliefert, gebaut aus `source-manifest.json` + `src/**` + `styles/**` mit `python3 tools/build.py` (byteidentisch reproduzierbar, `--check` in der GitHub-Action). Stand 17.11.2026: Auslieferung **29 `<script>`-Blöcke** und **78 `<style>`-Blöcke** (ohne Diagnoseschichten, verdichtet); Diagnose-Fassung (`--diag`) 38/78; **keine externen `<script src>`**.

## Gedankliches Komponentenbild

- **Main Room / Play und Echtzeit:** Keyboard, Partikel, Wave/Audio-Player, Drums, Timing, Routing, Volume/Pan/EQ und Master-/Mix-Pfade.
- **Rhythmik:** Main-Room-Transport mit gemeinsamen Beat-/Bar-Referenzen; Drum Pattern Manager (aktueller Owner), daneben ältere/Legacy-Drum-Komponenten. Dub Echo baut auf dem **aktuellen** Drum Rack auf, nicht dem Legacy-Drum-System.
- **Root Follow Loop:** zwei Wege. Material (Audio) läuft granular über den residenten Worklet (Fragment-Profil, Vorbereitungs-Worker als klassischer Worker, damit es auch per `file://` geht). Ein Melodic Loop kommt als Notenplan und wird **synthetisiert**: Werks-Synths als Oszillator-Stimmen, Nodal über den Nodal-Live-Spieler, Entrophon als C11-Render je Note auf der gefolgten Frequenz (`src/audio/rfl/03_nodal_direct.js`, `04_entrophon_direct.js`); nur Roh-Audio-Blöcke darin bleiben granular (Hybrid). Gerendert wird nur noch bei eigenen Instrumenten.
- **Klanggeneratoren / Tuning:** Nodal, Entrophon/Spectral Forge, Root Follow, harmonische und mikrotonale Bezugssysteme, Keyboard-/Instrument-Owner. Keine pauschale 12-EDO-Verallgemeinerung.
- **Wave Editor:** eigenständiger PCM-/Edit-Kernel (Script 15) plus UI/Operations im Hauptprogramm; Golden Move, Gain/Volume, Copy/Mixpaste, Undo/Redo mit Snapshots. Seit MTW-01/03 (14.11.2026) ist der Kern auch der **eine Mess- und Lieferkern** für Wave Editor und Multitrack (`loudness`: BS.1770-Lautheit, True Peak; `encodeWav`: 16/24 Bit, Float; `zeroCrossing`), und der Editor stimmt um bzw. ändert die Länge über die gemeinsame Offline-Pitch-Engine (`globalThis.__XenOfflinePCM`, derselbe Worker wie Materialspur und Raum IV).
- **Recording / Export:** Long Master Recording mit chunkbasiertem temporärem Audiostore, Export WAV/FLAC und Sicherheits-Fallback. Nicht mit Paketstation-Backup verwechseln.
- **Persistenz:** Sessions, Drumbeats, Instrumente, EQs und Ressourcen haben unterschiedliche bestehende Besitzer; aktives Browserprofil/localStorage/IndexedDB/OPFS werden nicht durch HTML allein portabel.
- **Package Station / Eye:** Benutzerdateien als `.xenpack` exportieren/importieren bzw. vorhandene Inhalte inspizieren/gezielt löschen. Daten-Owner, referenzierte/mehrfach genutzte Assets und Export-vs-Löschen-Selektion schützen.
- **Visual-/Diagnoseadapters:** Start-Up-Diagnostik, Power Trace, Spectral Visuals, LCR Collector, Sound Path Inspector. Nicht in den Audio-Hot-Path überführen, wenn der Adapter nur lesend sein soll.

## Praktische Suche

`docs/HOTSPOTS.json` (Einstiegspunkte mit Quelldatei und HTML-Zeile; Zeilen gelten nur für den jeweils letzten Build) und `docs/SOURCE_TREE_STATUS.json` (Herkunft je Quelldatei) sind die Lesekarten; die frühere `source_reference/`-Ablage gibt es nicht mehr. Verwende `rg -n` und zeilenbasierte Schnitte. Vor einer Änderung am großen Script 10 die Aufruf- und Consumer-Kette verfolgen; viele Parameter oder React-Hooks sind über die Datei verteilt.

## Audio-Lifecycle und Runtime

Zustände wie `AudioContext`, `OfflineAudioContext`, `DelayNode`, `GainNode`, `AudioParam`, Echtzeit-Clock, bereits laufende Scheduled Events und App-Mount/Unmount haben unterschiedliche Lebenszyklen. Vermeide neue Loop-Timer bei jedem Render, versehentlich doppelte Subscriber und dynamisch verlorene Transient-States. Bei Firefox existiert eine dokumentierte Kurven-/Ramp-Regression. Reine JS-Syntax sagt nichts über Artefakte, Klicks, Latenz oder Pegel.

## Vorsicht bei DUB03

Aktueller Code (`function __xenDrumEchoTimes`): Basistime in `bar*ratio` oder frei in ms, `feel=...*bar/32`, Links/Rechts-Rate, First-Tap-Offset, Clamp auf 3,9 s. Das Segmentraster wird live aus `__mlSharedDrumMachine` gelesen (fallback auf gleichmäßige 16). Die `bar=__xenDrumEchoStep()*16`-Konstruktion muss bei einem künftigen echten globalen Odd-Meter-Modell **funktional** überprüft werden. Unabhängig davon hat das bereits bestehende DUB02-Feature eigene Modi und einen eigenen Timingvertrag. Eine Metapher über universelle Musikzeit ersetzt hier keinen Test.

`__xenNParamsPublish` begrenzt die UI/Persistence-Arbeit auf ca. 80 ms, während Audio-Parameterwert-Schreibungen unmittelbar erfolgen sollen. Verifiziere die Stelle des tatsächlichen `updateNParams`-Aufrufs und den State-Owner, bevor ein Optimierungspatch daraus eine andere Semantik macht.
