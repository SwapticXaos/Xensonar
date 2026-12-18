# Live Room Grid im Wave Editor

Wähle im Hauptraum Tuning, Modus und offene Stufen. Manuelle Tonhöhenversätze gehen in die Zielstufen ein. Öffne im Wave Editor die Spektralansicht und wähle **Live Room Grid**. Die violette Taste zeigt das aktive Raster und öffnet die Grid Workbench.

## Der erste Vergleich

1. Markiere einen Akkord oder eine Phrase. Für die gesamte Datei markiere alles. Bei einer einzelnen Einfügemarke verwendet der Editor den Songpart darunter oder, ohne passenden Songpart, die ganze Datei.
2. Wähle **Root**. Mit **Song root** schätzt XenSonar den Grundton der Aufnahme. **Live Room root** übernimmt die absolute Stimmung des Hauptraums. Für die Übertragung eines exakten Referenztons verwende **Live Room root**.
3. Starte mit **Tune**, **Natural** und **Full sound**. Bei fertigen Mischungen mit Schlagzeug probiere **Mix · protect hits**.
4. Klicke **Preview**. Während der Wiedergabe schaltet **Original** am selben Abspielpunkt zwischen Quelle und Bearbeitung um. Die Vorschau verändert die Datei nicht.
5. Die Grafik zeigt pro erkannter Note die geschätzte Ausgangsfrequenz in Grau und die geplante Tonhöhe in Cyan oder Rosa. Zeige auf eine Linie oder fokussiere die Grafik und benutze ← und →. Home und End springen zur ersten und letzten Note. Die Anzeige nennt Startzeit, Frequenzen und Verschiebung in Cent. Sie beschreibt die geplante Korrektur der Tonmitte. Der tatsächliche Verlauf hängt auch von Vibrato, Stärke und Tonerkennung ab.
6. **Apply Live Room Grid** übernimmt bei gleichen Einstellungen die berechnete Vorschau. **Undo** nimmt den Schritt zurück.

## Welche Einstellungen passen zur Aufnahme?

| Ziel | Pitch motion | Sound |
| --- | --- | --- |
| Ein Instrument samt allen Obertönen umstimmen | Natural | Full sound |
| Langsames Wegdriften korrigieren, Vibrato weitgehend erhalten | Steady | Voice · keep formants |
| Aus einem schwankenden Ton eine stabile Bordunstimme machen | Locked | Full sound |
| Tonale Anteile einer Mischung umstimmen, kurze Schläge schützen | Natural oder Steady | Mix · protect hits |

**Natural** verschiebt jede erkannte Note um einen festen Betrag. **Steady** schätzt den langsamen Verlauf mit einem geglätteten Zeitfenster. **Locked** folgt auch schnellen Abweichungen innerhalb einer Note. **Strength** dosiert die Korrektur.

**Voice** gleicht die spektrale Hüllkurve nach der Verschiebung an das Original an. **Mix** trennt anhaltende spektrale Spitzen mit einer weichen Maske vom Rest. Der Rest bleibt in seiner ursprünglichen Stimmung und Stereolage. Bei einem dichten Mix, sehr kurzen Noten und überlappenden Obertönen können einzelne Tonanteile in beiden Komponenten landen. Vergleiche deshalb besonders Snare, Konsonanten und Hallfahnen.

## Harmonie gestalten

- **Tune** sucht nahe offene Stufen. Eine reine Quinte über 440 Hz liegt bei 660 Hz. Der Unterschied zur gleichstufigen Quinte beträgt rund 1,955 Cent.
- **Mode Shift** ordnet erkannte Skalenstufen der Zielskala zu. Eine längere Phrase mit mehreren Stufen erleichtert die Zuordnung.
- **Open Chord** hält die Basslage und verteilt die oberen Stimmen auf weiter entfernte Stufen. **Tighten** rückt sie zusammen.
- **+ Tetrad** ergänzt drei gleichzeitig erkannte Zielstufen um eine freie vierte Stufe. Die Obertöne stammen aus der oberen Stimme. Die Stärke steuert auch den Pegel der Ergänzung.

## Grenzen

Die Analyse schätzt bis zu sechs Stimmen je Zeitfenster. Sehr ähnliche Tonhöhen und gemeinsame Obertöne können mehrdeutig sein. Bei Standardabtastraten beträgt die minimale Auswahl 160 ms, bei sehr niedrigen Abtastraten mindestens 4096 Samples. Eine zu kurze Auswahl bleibt unangetastet. Lange Bereiche werden in überlappenden Fenstern verarbeitet. Eine durchgehaltene Note kann in der Grafik an einer Fenstergrenze in zwei Abschnitte zerfallen.
