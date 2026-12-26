# Tonal Map im Wave Editor

Branch `feature/song-structure-ts`, Vergleichsbasis `3345ce2`. Ziel ist eine belastbare Aussage über das tonale Zentrum im **Gesamtmix**. Ein gut erkennbares E genügt nicht für E-Dur. Die Auswertung trennt Zentrum, Tongeschlecht, mögliche modale Färbung und Abweichung vom temperierten Raster. Sie isoliert keine Stimme und ändert weder Audio noch Schnittgrenzen.

## Einstieg für die nächste Bearbeitung

- `src/ts/wave/tonalMap.ts` enthält die reine Factory. Alle Laufzeitabhängigkeiten müssen innerhalb der Factory liegen. `songStructure.ts` exportiert sie, `src/rooms/00_song_parts.js` bindet sie direkt und als serialisierte Funktion im Blob-Worker ein. Der Testhelfer `tests/helpers/song_analysis.cjs` bildet diesen Weg nach.
- `timeline` verarbeitet das dezimierte Signal mit 4096 Samples Hann-Fenster und 250 ms Schrittweite. Interpolierte Peaks zwischen 55 und 2000 Hz werden auf plausible Obertöne geprüft. Bei Teilton 5 und höher muss auch der dritte Teilton vorhanden sein. Sonst kann die Filterung eine echte Durterz über einem tiefen Bass verschlucken.
- `keyChroma` v2 enthält zwölf Werte von 0 bis 255 pro Sekunde und einen optionalen Centwert je Sekunde. Die zirkuläre Schätzung relativ zu A440 gilt modulo 100 Cent. Sie verlangt eine Konzentration über 0,4 und im abgefragten Bereich mindestens 30 % Abdeckung. Fehlende Werte bleiben null. Alte Maps bleiben lesbar. Für neue Peakdaten gespeicherte Analysen per ↻ erneut berechnen. Bei Änderungen am Zeitraster beide Remap-Pfade in `00_song_parts_edit.js` prüfen.
- `range` gewichtet angeschnittene Sekunden proportional. `classify` vergleicht 24 Krumhansl-Kessler-Profile. Der Score ist eine Korrelation, keine Wahrscheinlichkeit. Für ein Zentrum gelten mindestens 0,48 Korrelation, über 0,035 Vorsprung vor einem anderen Zentrum und ausreichend Kontrast. Die passende Terz muss mindestens 0,18 erreichen und die andere um mindestens 0,10 übertreffen. Der Profilvorsprung vor der anderen Tonart desselben Grundtons muss mindestens 0,045 betragen. Alle Schwellen sind Heuristiken. Ausgaben sind gerundet.
- Für die UI in `02_lab_meter_and_parts.js` immer zuerst `centerKnown` prüfen. Bei false ist selbst `pc` nur Kandidat. Bei `minor === null` bleibt das Tongeschlecht offen. `profile` dient der Diagnose. Die separate Analyse „Key & scale“ über Tonhöhenlinien hat einen eigenen Auswertungspfad.
- Harmonisch Moll ist ein möglicher Hinweis bei Mollterz, kleiner Sexte, hervortretendem Leitton und mindestens zwei dominanten Halbtonschritten zum Zentrum. Die Sekundenauflösung übersieht schnelle Bewegungen. Breite Chromatik sperrt diese Zusatzdeutung.

## Reproduktion

Node mit Projektabhängigkeiten, ffmpeg und ffprobe verwenden. Die Aufnahmen werden lokal bereitgestellt. Keine Audiodaten oder abgeleiteten Zeitreihen einchecken.

```sh
node tools/meter_bench/tonal.cjs "$PUPPETS" 0:52 52:129 139:210 213:399 342:369 409:477 479:516
node tools/meter_bench/tonal.cjs "$DIGEST"
node --test tests/{song_key,tonal_map,song_parts_reorder,song_parts_edit,meter_map}.test.cjs
npm run typecheck:wave && npm run typecheck
node tools/build.cjs && node tools/build.cjs --check && npm run check:arch
```

Die erste JSON-Zeile beschreibt das ganze Stück. Die weiteren Zeilen folgen den Abfragen in Sekunden. Das Werkzeug begrenzt das Ende auf die Dateilänge. Für den Vergleich mit der UI dieselben Zeitgrenzen verwenden. Automatische Parts weichen vom manuellen Feinschema ab.

| Lokale Aufnahme und Bereich | Ausgabe | Bestes Profil | Korrelation |
|---|---|---|---|
| Master of Puppets, 44,1 kHz, gesamt | E-Moll, breite Chromatik | E-Moll | 0,76 |
| 0–52 s | Zentrum E | E-Moll | 0,62 |
| 52–129 s | E-Moll | E-Moll | 0,65 |
| 139–210 s | E-Moll | E-Moll | 0,66 |
| 213–399 s | E-Moll | E-Moll | 0,79 |
| 342–369 s | Zentrum E | E-Moll | 0,61 |
| 409–477 s | E-Moll | E-Moll | 0,76 |
| 479 s bis Ende | Zentrum E | E-Dur | 0,67 |
| Digest Five, 48 kHz, gesamt | G-Dur | G-Dur | 0,83 |

Auf beiden Dateien blieb das komplette Parts-Array gegenüber der Basis gleich. Digest Five behielt fünf Counts bei 162,79 BPM. Nur das Metrum ist hier vom Nutzer bestätigt. Die frühere Gesamtanalyse von Master of Puppets ergab lokal bereits E-Moll. Die frühere Dur-Ausgabe ließ sich für das zweite Solo und den Schluss reproduzieren. Im Schluss beträgt der neue Profilabstand nur 0,03. Im Mittelteil ist harmonisch Moll bisher nicht zuverlässig nachgewiesen.

## Prioritäten und Abnahme

1. **Lokale Akkorde gegen Tonart abgrenzen.** In Chromium nach Import im Wave Editor den automatisch geschnittenen Teil 7:49–7:59 prüfen. Er meldet C-Dur innerhalb einer längeren E-Moll-Passage. Kurze Fenster mit dem Umfeld und wiederkehrenden Formteilen vergleichen. Gegenprobe mit echten Modulationen und langen Einzelakkorden. Wechsel dürfen durch Glättung nicht verschwinden.
2. **Leittonbewegung messen.** Vor der Sekundenaggregation in 250-ms-Frames stabile Peakverläufe verfolgen. Bass und Oberstimme getrennt bewerten. Wiederholte Auflösungen gegen chromatische Durchgänge, dominante Durakkorde und bloße Obertöne testen. Den Mittelteil anhand der Nutzergrenzen unterteilen. Kein festes Label für den ganzen Abschnitt erzwingen.
3. **Unabhängig validieren.** Weitere freigegebene, annotierte Titel vor der Abstimmung nach Song in Entwicklung und Blindtest trennen. Zentrumstreffer, Dur/Moll-Fehler bei richtigem Zentrum, Anteil offener Aussagen und Centfehler separat melden. Für Stille, Rauschen und reine Quinten falsche sichere Aussagen zählen. Ein höherer Anteil offener Antworten allein ist kein Qualitätsgewinn.
4. **Integration prüfen.** Chromium-Import wurde lokal mit der 44,1-kHz-Aufnahme geprüft. Firefox und Desktop noch prüfen, insbesondere Altprojekte, Neuanalyse, Verschieben, Duplizieren, Löschen und Undo. Beim weiteren Ausbau Laufzeit, Speicher und das enge Größenbudget von index.html beachten.
