# PATCH SCALE-ARCHIVE-01 · Skalen-Browser in der Grid Workbench

Stand 2027-01-02.

## Bedienung

Grid Workbench → **Scale Archive**. Suchen (Name, Beschreibung), filtern (Tonzahl, Periode, nur Verhältnisse), **Listen** oder einzelne Töne anklicken,
**Import** legt das Raster in die Tuning Library, **Use now** macht es zum Raster des Live Rooms. Anhören und Importieren ändern das gespielte Raster nicht.

Der Modus bleibt beim Wechsel erhalten: Mit „Harmonic Minor“ sind von 43 Tönen nur sieben offen, mit „Chromatic“ alle.

## Woher die Skalen kommen

- **Startauswahl:** 69 Stimmungen, aus ihren veröffentlichten Definitionen berechnet (`src/scalearchive/02_starter.js`).
- **Scala-Archiv** der Huygens-Fokker-Stiftung (Version 94: 5.401 Skalen): lädt man einmal selbst herunter und zieht die ZIP-Datei ins Fenster.

Das Archiv liegt Xensonar nicht bei. Auf der Seite der Stiftung war keine Lizenz zur Weitergabe des Archivs zu finden (geprüft am 2027-01-02); das Programm Scala
darf nur kostenlos und als Gesamtpaket verteilt werden. Ein Abruf aus der Seite heraus scheitert, weil der Server keinen CORS-Kopf sendet.
Mit einer Erlaubnis ließe sich das Archiv als eigene Datei (etwa 380 KB) neben `index.html` legen.

## Aufbau

- `01_archive.js`: ZIP-Leser (Stored, Deflate; Grenzen: 50.000 Dateien, 1 MB je Skala), Suche, Speicher. IndexedDB `xensonar-scale-archive-v1`, ein Eintrag, eine Zeile je Skala.
- `03_panel.js`: Oberfläche. Nur die sichtbaren Zeilen der Liste sind im DOM.
- Import über den vorhandenen Scala-Adapter (`__xenScalaImport`). Dessen Regeln gelten weiter: 0,1 Cent Genauigkeit, Töne außerhalb der Periode
  fallen weg (die Zahl wird angezeigt), Skalen mit fallender Periode werden mit Begründung abgelehnt.
- Chunk `scale-archive`, geladen beim ersten Öffnen des Reiters.

## Mit behoben

In Textfeldern der Grid Workbench gingen Leertaste, Pfeiltasten, Pos1 und Ende nicht, weil das Fenster sie abfing.

## Größe

`index.html`: 11,31 MB. Budget von 11,3 auf 11,35 MB angehoben.
