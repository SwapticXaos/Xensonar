# SONG-SOUNDS-01 · Ein Song nimmt seine Synth-Klänge mit (N07)

Bisher merkte sich ein Song bei Holomorph, Aetherloom, Psy Lab und Classic nur den **Namen** des Klangs. In einem anderen Browser
oder auf einem anderen Rechner fehlte ein eigener Klang ganz (Holomorph spielte dann Glass Orbit), ein veränderter Werksklang
spielte unverändert. Nodal und Entrophon brachten ihre Instrumente schon vorher mit.

## Was gilt
- **Speichern** legt für jeden Klang, den Partikel, Wave Starter und Keyboard des Songs benutzen, die hörbaren Werte in den Song, auch
  die noch nicht gesicherten Änderungen.
- **Öffnen** spielt diese Werte. Die Bibliothek wird dabei **nie** beschrieben.
- Klänge, die es nur im Song gibt, stehen im Menü als „Name · Song“. „Save as…“ macht daraus einen eigenen Klang.
- Gibt es denselben Klang auch in der Bibliothek, aber mit anderen Werten, gilt die Fassung des Songs, und das Fenster zeigt
  „From the song“. Änderungen bleiben dann beim Song. „Reset“ holt die Fassung der Bibliothek, „Save“ übernimmt die des Songs in den
  eigenen Klang.
- Sobald beide gleich sind, führt wieder die Bibliothek.
- Der nächste Song räumt die Klänge des vorigen ab.

**Folge:** Wer einen Klang nach dem Speichern eines Songs verändert, hört beim Öffnen des Songs wieder den gespeicherten Stand.
Ältere Songs ohne Klänge spielen wie bisher die Bibliothek.

## Format
In `songPerformance.sources.definitions`, dessen `version` 1 bleibt:

```json
"synths": { "version": 1, "sounds": { "holomorph:user:…": { "name": "…", "params": { } } } }
```

Schlüssel ist die ganze Klang-Id, den Inhalt von `params` kennt nur die Familie. Höchstens 64 Klänge mit je 64.000 Zeichen; die
Grenze von 512.000 Zeichen für alle Song-Quellen gilt weiter. Beschädigte Daten oder eine neuere `version` ergeben einen Fehler,
bevor etwas geändert ist. Ältere Fassungen von XenSonar überlesen das Feld (deshalb liegt es in `definitions`, denn unbekannte
Felder eine Ebene höher lehnen sie ab).

Die **Arbeitskopie**, die der Browser laufend sichert, enthält nur, was ein geöffneter Song mitgebracht hat. Sonst würde sie nach
einem Neuladen spätere Änderungen an der Bibliothek verdecken.

## Wo
- `src/ts/live/songSounds.ts`: Prüfung und die eine Klangbank der Seite. Die Ablagen der Familien fragen sie, bevor sie ihre
  Bibliothek nehmen.
- `__XenSynthRegistry.captureSongSounds`: fragt zu jedem Text der Spureinstellungen die zuständige Familie (`songSound`). Eine neue
  Familie mit eigener Ablage braucht `songSound` und die Abfrage der Bank.
- Schreiben abschalten, Lesen behalten: in `captureSongSources` (`src/mix/03_meta_menu__before_v2-session-store.js`) die Zeile
  weglassen, die `definitions.synths` setzt.

## Geprüft
- `tests/song_sounds.test.cjs`: Ablage, Bank, Prüfung, Registry.
- `tests/e2e/song_sounds_two_profiles.cjs`: zwei getrennte Browserprofile, drei Spuren, gleiche Werte in beiden, Bibliothek von B
  unverändert, Änderung und Neuladen, Rückkehr zur eigenen Bibliothek. Drei Klänge brauchen dort 1.315 Zeichen.

Verglichen sind die Werte, die in die Synths gehen, nicht das Gehörte.

## Offen
Im Psy Lab gibt es für einen gleichnamigen Klang keinen eigenen Weg von der Song-Fassung zurück zur Bibliothek; dazu einen anderen
Song öffnen. Samples und VST3-Plug-ins reisen nicht im Song mit.
