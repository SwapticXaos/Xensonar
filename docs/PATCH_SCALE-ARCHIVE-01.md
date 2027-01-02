# PATCH SCALE-ARCHIVE-01 · Skalen-Browser in der Grid Workbench

Stand 2027-01-02.

## Bedienung

Grid Workbench → **Scale Archive**. Suchen (Name, Beschreibung), filtern (Tonzahl, Periode, nur Verhältnisse), **Listen** oder einzelne Töne anklicken,
**Import** legt das Raster nur in die Tuning Library. **Use now** importiert, macht es zum Raster und schließt das Fenster; beim nächsten Öffnen stehen Suche, Auswahl und Listenplatz noch da. Anhören und Importieren ändern das gespielte Raster nicht.

Der Modus bleibt beim Wechsel erhalten: Mit „Harmonic Minor“ sind von 43 Tönen nur sieben offen, mit „Chromatic“ alle.

## Woher die Skalen kommen

- **Startauswahl:** 69 Stimmungen, aus ihren veröffentlichten Definitionen berechnet (`src/scalearchive/02_starter.js`).
- **Scala-Archiv** der Huygens-Fokker-Stiftung (Version 94: 5.401 Skalen), gesammelt von Manuel Op de Coul: **Load archive** holt es einmal (1,7 MB), danach liegt
  es im Browser. Eigene `.scl`- und ZIP-Dateien gehen über **Choose file…** oder Hineinziehen.

Das Archiv liegt unverändert in `public/scales/` und wird mit der Webseite veröffentlicht, nicht in `index.html`. Eine Lizenz zur Weitergabe war auf der Seite der
Stiftung nicht zu finden; der Autor ist gefragt (Januar 2027). **Wieder herausnehmen:** Ordner `public/scales/` löschen. Der Browser verweist dann auf die Originalseite.

Von einem Server aus kommt die Datei von nebenan, sonst (lokal geöffnete HTML, Desktop-App) von `swapticxaos.github.io`. Direkt von der Stiftung geht es nicht, weil
deren Server keinen CORS-Kopf sendet.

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

## SCALE-ARCHIVE-02: Skalen über viele Oktaven, Pfeiltasten

**Problem.** Manche Dateien des Archivs sind keine sich wiederholende Skala, sondern eine Liste von Tonhöhen (`solar`: acht
Töne über zehn Oktaven). Das Raster des Live Rooms zeigt drei Oktaven, also fehlten die meisten Töne; beim Vorhören lagen
sie über dem Hörbereich.

**Lösung.** `foldScale` (`src/scalearchive/01_archive.js`) legt jeden Ton in dieselbe Oktave. Hat die Skala eine übliche
eigene Periode (1100 bis 2000 Cent, z. B. Tritave), bleibt diese. Verhältnisse bleiben exakte Verhältnisse, doppelte Töne
fallen zusammen. Diese Form steht zuerst, wenn
- die Datei als Raster gar nicht lesbar ist (Periode nicht aufsteigend),
- Töne außerhalb der Periode liegen (sie gingen beim Import bisher verloren), oder
- die Periode breiter als drei Oktaven ist und die Stufen nicht gleich groß sind.

Im Archiv von Scala betrifft das 78 von 5.401 Skalen. Mit **In one octave / As written** lässt sich umschalten; auch andere
Skalen ab etwa zwei Oktaven (z. B. Mbira) bieten beides, dort steht die Originalform zuerst. „Use now“ im Live Room stellt
den Modus auf Chromatic, damit alle Töne offen sind.

**Tasten.** ↑ ↓, Bild auf/ab, Pos1/Ende wandern durch die Liste (auch aus dem Suchfeld: ↑ ↓ und Bild auf/ab), Enter spielt vor.
Der Live Room bekommt diese Tasten nicht.
