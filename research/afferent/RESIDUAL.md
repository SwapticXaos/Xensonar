# Zwei Wege vom Klang zur nächsten Entscheidung

Umsetzung der ersten Modellprüfung und des zweiten Instruments aus dem bereitgestellten Bericht *XenSonar Research – Interdisciplinary Cognitive Synthesis*. Der Bericht kannte den veröffentlichten Afferent-Stand 2c6e8b1. Hier ist auch der spätere lokale Stand bb9181eb mit Prägung und Hörstudie berücksichtigt. Die Versuche laufen als eigenständige Dateien. Die Live-Pfade und der Desktop-Build bleiben unverändert.

## Spielen

1. **Residual.html** im Browser öffnen und bei geringer Lautstärke auf **Hörbeispiel** drücken. Auf sechs Wiederholungen folgen eine leise zweite Stimme, derselbe Eingang ohne Spielbefehl und ein Spielbefehl bei Stille. Die untere Kurve zeigt den Rest. Das separate **Residual-AB.wav** spielt ab 0 s den Eingang und ab 6,44 s das Ergebnis bei gemeinsamer Verstärkung.
2. **1, 4, 5** vergleichen. Die Sensordaten dieser drei Kontakte sind identisch. Nur die Information über die eigene Bewegung ändert sich. Über „Abhören“ den Eingang, einen Hochpass und die Schätzung ohne Gestenwissen ausprobieren. Der nächste Kontakt übernimmt die gewählte Einstellung. Die Pegelanzeige gilt für den letzten Kontakt.
3. **6** ausprobieren, dann Lernen aktivieren und mehrmals 6 wiederholen. Die Begleitstimme verschwindet mit der Zeit ebenfalls. Halten, dann **1** spielen. Die nun fehlende Begleitung kann als Gegenwelle hörbar werden. Das Modell lernt zeitliche Verlässlichkeit. Es kann sich über die Herkunft eines Klangs irren.
4. **A + B einprägen** stellt die sechs Beispiele je Geste wieder her. Versatz auf 1 ms, Kontakt **1** spielen. „Versatz schätzen“ aktivieren und erneut spielen. Bei **7** ist der Eingang stumm. Der Rest kann trotzdem laut sein. Das ist die fehlende erwartete Wellenform mit umgekehrtem Vorzeichen.
5. Der Blindvergleich und das Hörbeispiel verwenden jeweils eigene reproduzierbare Bedingungen, unabhängig von den Einstellungen der Spielfläche. WAV exportiert den letzten Klang der Spielfläche bzw. das zuletzt abgespielte Hörbeispiel.

## Woher die Idee stammt und was belegt ist

| Stufe | Aussage | Status |
| --- | --- | --- |
| Biologischer Ausgangspunkt | Vorhersagbare sensorische Folgen eigener Bewegungen können in elektrosensorischen Systemen abgeschwächt werden. | Aus dem Nutzerbericht, Abschnitt „Efference Residual Instrument“. Primärliteratur in diesem Schritt nicht eigenständig geprüft. |
| Abstraktion | Ein zusätzlicher Bewegungskanal kann zwei identische Eingangssignale unterscheidbar machen. | Hypothese über verfügbare Information. |
| Mathematische Realisierung | Zwei Schablonen pro Zeitfenster, normalisierte LMS-Aktualisierung. | Bekannte adaptive Filtertechnik. Bei getrennten Einheitsbefehlen identisch mit zwei exponentiellen Mittelwerten. Kein Neuheitsbeleg. |
| Musikalische Entscheidung | Der Fehler wird selbst hörbar. Ein vertrauter Anschlag kann durchsichtig werden und eine andere Stimme freilegen. | Künstlerischer Entwurf. Die Wellenform ist messbar, ihre musikalische Deutung offen. |
| Widerlegung | Bei identischem Eingang darf ein Modell ohne Befehl die drei Fälle nicht anhand des Eingangsklangs unterscheiden. Teste zusätzlich falsche Befehle, zeitlichen Versatz, latente Mischungen und wiederkehrende Fremdklänge. | Für die hier definierten synthetischen Fälle geprüft. Keine Aussage über beliebige Aufnahmen. |

## Modell und Gegenproben

Pro Anschlag werden 560 ms Monosignal betrachtet. Für jedes Sample i sagt das Instrument aus zwei Stellwerten u und den beiden gelernten Impulsantworten w die Summe ŷᵢ = uᵀwᵢ voraus. Die Ausgabe ist yᵢ − Tiefe · ŷᵢ. Lernen verwendet den vollständigen Fehler eᵢ = yᵢ − ŷᵢ vor der Aktualisierung. Anschließend gilt wᵢ ← wᵢ + 0,55 · eᵢ · u / ‖u‖². Ohne Befehl wird kein eigenes Signal geschätzt oder gelernt. Das Modell sieht weder getrennte Klangspuren noch eine Kennzeichnung des Fremdsignals. Die ersten beiden Stellwerte sind Einheitsvektoren. Die Zwischenposition verwendet je 1/√2. Das ist eine lineare Interpolation der Antworten mit normiertem Eingangsvektor und kein Nachweis allgemeiner Transferfähigkeit.

Die Kontrollen sind ein gemeinsames exponentielles Muster aller Lernkontakte mit gleicher Lernrate und ein Hochpass erster Ordnung bei 180 Hz mit Neustart pro Kontakt. Das gemeinsame Muster kennt die Zeitpunkte, aber keinen Befehl. Die drei Lesarten von A verwenden exakt dieselben Eingangssamples. Die Kontrollen erzeugen für alle drei Fälle jeweils denselben Ausgang. Auf den Adaptionsvergleich mit auf Null gestelltem Versatz haben die Zeitkorrekturen keinen Einfluss.

| Messung bei 44,1 kHz | Rest relativ zum RMS von A |
| --- | ---: |
| A nach sechs früheren Lernkontakten A | −41,61 dB |
| A ohne Spielbefehl | 0,00 dB |
| A mit Befehl B | +2,44 dB |
| A mit um 1 ms verspätetem Eingang | +4,08 dB |
| Derselbe Fall mit geschätztem Versatz | −41,61 dB |
| Stille mit Befehl A | −0,07 dB |

Die 41,61 dB folgen bereits aus 20 log₁₀(0,45⁶). Die Messung bestätigt hier die Implementierung. Ein simpler befehlsabhängiger Speicher kann dieses Verhalten reproduzieren. Die eigentliche Hörfrage ist, ob der Unterschied zum einfacheren gemeinsamen Muster musikalisch nutzbar ist.

Die optionale Schätzung im gehaltenen Modus sucht über 0 bis 5 ms den höchsten normierten Korrelationswert über 0,8 mit den ersten 12 ms der Vorhersage. Bei unzureichender Übereinstimmung bleibt der Versatz null. Die Schätzung kennt den simulierten Versatz nicht. Sie benötigt bis zu 17 ms Eingang und ist ein Offline-Versuch. Getestet wurden 0, 0,1, 0,5, 1, 2 und 5 ms bei 44,1, 48 und 96 kHz, jeweils auf ganze Samples gerundet. Bei Aufnahmen mit Geräuschen und anderen Wellenformen bleibt die Fehlerrate offen. Das Spielen löst diskrete berechnete Fenster aus. Der nächste Kontakt beendet die Wiedergabe des vorigen. Lernen verarbeitet auch bei schnellem Wechsel immer das ganze Fenster. Es gibt keine laufende Mikrofoneingabe oder akustische Echounterdrückung.

## Räumliche Gegenprobe für Afferent

2c6e8b18bc22bcfe5e8ea3677f106b560e07c9c2 wurde in einem separaten Verzeichnis aus dem Git-Archiv gebaut. TypeScript, 13 Tests und die alten Messungen liefen durch. Bei Prisma ergaben sich bei 44,1 kHz und Steifigkeit 0 / 0,0016 / 0,02 die Werte 822 / 793 / 1291, bei abgeschalteter Rückwirkung dreimal 2184. Der ältere Stand kann mit `git archive 2c6e8b1 research/afferent` aus dem Repository-Stamm in einen separaten Ordner entpackt werden. Wie im Hauptprojekt muss dort tools/slim/node_modules verfügbar sein.

`matrix.cjs` arbeitet mit dem Prüfmodell auf dem Forschungsbranch. Bei Prisma bleiben die äußeren Eingaben konstant. Pro Tick werden alle 104 **bereits komprimierten lokalen Aktivitätswerte** aufgezeichnet. Erneute Einspeisung in gleicher Zuordnung muss samplegenau dieselbe Ausgabe erzeugen. Danach vertauscht eine vorab festgelegte Permutation die Orte über den gesamten Lauf. Zu jedem Zeitpunkt sind damit alle Werte und deren Summe erhalten. Die Vertauschung betrifft die Rückmeldung, anders als das ältere Vertauschen der hörbaren Anschlagorte.

| Acht Sekunden Prisma | 44,1 kHz | 48 kHz | 96 kHz |
| --- | ---: | ---: | ---: |
| Modale Aktivität / identische Wiedereinspeisung | 793 | 790 | 790 |
| Fünf räumliche Vertauschungen, Spannweite | 254–333 | 251–333 | 251–333 |
| Aufgezeichneter räumlicher Mittelwert | 351 | 351 | 351 |
| Laufender globaler Mittelwert | 416 | 416 | 416 |
| Feste statt flexibler Zuordnung | 805 | 802 | 802 |
| Lokale kohärente Summe | 813 | 687 | 687 |
| Frequenzgewichtete Aktivität | 1797 | 1842 | 1842 |
| Phasenunabhängig aufsummierte Anregung im Sensor | 1247 | 1247 | 1247 |

Die Standardgröße summiert ortsgewichtete quadrierte Modenbeträge. Die kohärente Alternative quadriert erst nach der komplexen Summe und enthält dadurch Kreuzterme. Die Bandvariante gewichtet die modalen Beiträge mit weichen Flanken um 180 und 4500 Hz. Beide sind technische Näherungen. Weder mechanische Energie noch wahrgenommene Lautheit sind damit gemessen. Die phasenunabhängige Kontrolle addiert für den Sensor die quadrierten Einzelanregungen mit der jeweiligen Abklingrate. Der hörbare Synthesizer behält die normale Phasengeschichte.

Die Ortszuordnung ist für dieses Beispiel relevant. Die Auslösungsraten und Pegel unterscheiden sich deutlich. Die Tests trennen deshalb noch nicht räumliches Hören von Dichte oder Lautheit. Die Kontrollen verändern sowohl die Rekrutierung als auch die Schwelle, sofern diese den Sensor verwenden. Insbesondere wäre der Vergleich mit einer zentralen, auf gleiche Ereignisraten gebrachten Steuerung noch nachzuholen. Die Bandgewichtung verändert auch das mittlere Hemmungsniveau. Eine größere Zahl von Ereignissen ist kein Gütekriterium.

210 Zeilen in matrix.csv enthalten drei Abtastraten, je 54 Kombinationen aus Steifigkeit, Erholung, Kopplung und Rückmeldung, die Sensorkontrollen sowie drei Schrittweiten bei nominell 276 ms Erholung. Bei 44,1 kHz liefern 23, 46 und 92 ms Schrittweite 578, 793 und 1234 Ereignisse. Eine konstante Erholungsdauer genügt nicht für zeitliche Invarianz. Die Ausbreitungsgeschwindigkeit ändert sich mit. Die Spalte changed ist nur bei Vergleichen mit demselben Zeitraster belegt. Sie zählt abweichende binäre Ort-Zeit-Werte. Die Pegel sind vor Wiedergabeverstärkung und ohne Endblende gemessen.

## Verblindung und Übergabe

- Der ABX-Test vergleicht das befehlsabhängige mit dem gemeinsamen Muster, bei derselben Lautstärke nach Gesamt-RMS pro Folge. Acht zufällige Zuordnungen gehen der Einschätzung des Höreindrucks voraus. Einzelne Anschläge sind nicht angeglichen. Der Export enthält Reihenfolge, Zuordnung und Urteil. Der automatisierte Browsertest stimmt immer für A und prüft ausschließlich den Ablauf.
- Für eine andere KI nur den Inhalt von **04** weitergeben. Vor der zweiten Runde drei Hypothesen und Vorhersagen sichern. Erst dann **05.md** übergeben. **06.json** enthält die Lösung für die Versuchsleitung. Der feste Hochpass ist eine absichtlich triviale Negativkontrolle. Es wurde noch kein externes Urteil eingeholt.
- Vor einer Live-Integration sollten mehrere Personen unbekannte Klänge und Gesten testen. Besonders wichtig sind Verwechslungen zwischen einer gehörten neuen Stimme und einer fehlenden erwarteten Stimme. Ein besserer Ausgleich von Zeitversatz darf keine fremden Transienten ungewollt entfernen. Die Achse zwischen bloßer Klangänderung und eigenen Anschlägen bleibt eine eigenständige Frage. Die Auslassung zeigt, dass selbst reine Subtraktion wie ein neuer Anschlag wirken kann.
- Predictive Resonance, Sparse Imprint, Physarum und Critical Cochlea bleiben Forschungsvorschläge. Literatur- und Patentprüfung sowie eine unabhängige Hörstudie stehen aus.

## Reproduktion

Im Verzeichnis research/afferent mit denselben Entwicklungsabhängigkeiten wie für Afferent ausführen.

```sh
../../tools/slim/node_modules/.bin/tsc -p .
node build.cjs
node --test *.test.cjs
node matrix.cjs build
node residual-bench.cjs build
node residual-blind.cjs build
CHROMIUM=/usr/bin/chromium node residual-browser.cjs
```

Der letzte Schritt benötigt Playwright und Chromium. Die übrigen Schritte nutzen Node und die vorhandenen Werkzeuge unter tools/slim.
