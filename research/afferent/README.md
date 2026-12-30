# Afferent · Xensonar Research 02

[Residual, neue Rückkopplungsversuche und Messungen](RESIDUAL.md) · Eigenständiges zweites Forschungsinstrument.

[Einbindung in den Live Room und interaktive Hörstudie](LIVE_ROOM.md) · Entwurf für Room I und Nodal Center.

**Kann ein Klangkörper die zeitliche Gestalt seiner eigenen Anregung mitbestimmen?** Afferent ist ein spielbarer TypeScript-Versuch auf dem Kollaborationsbranch. Er läuft separat vom Wave Editor. Das frühere A→A′-Experiment stellte die Frage nach der Übertragbarkeit einer Beziehung. Hier wird die Beziehung zwischen Bewegung, Kontaktort und Klang in einem geschlossenen Kreis erzeugt. Die Signalkette ist neu.

## Versuch 04 · Gabelung und Vorresonanz

**Gabelung** wählen und abspielen. Die ersten vier Gesten enden vollständig. Bei den letzten beiden spielst du gedanklich die fehlende dritte Taste mit. Das Netz hört auf die Bewegungsrichtung. Unter **Nur letzter Kontakt** kennt die Gegenprobe allein die aktuelle Position. Punkte zeigen externe Kontakte, Rauten eingetretene Antworten. Die Zahlen beziehen sich auf die Bahnen von 1 bis 8. Alle Kontakte liegen am mittleren Ort.

| Gelernte Bewegung | Neuer Anfang | Erwartetes Ziel | Abstand der Eingaben | Wartezeit bis zur Antwort |
| --- | --- | --- | --- | --- |
| 1 → 3 → 6 | 2 → 4 | 7 | 120 ms | 200 ms |
| 5 → 3 → 8 | 6 → 4 | 1 | 320 ms | 520 ms |

1. **Prägung halten** wählen. Dann **Einspielen**, mit den Zifferntasten 2 und 4 in kurzem Abstand spielen. Nach einer Sekunde 6 und 4 etwas langsamer spielen. Die gleiche letzte Taste lässt zwei verschiedene Bahnen antworten. Mit **Tempofolge** auf null bleibt die Wartezeit in beiden Fällen bei 320 ms.
2. **Nur Vorresonanz** aktivieren. Jetzt kann der Nachklang der zweiten Taste schon während der Wartezeit in die erwartete Bahn fließen. Die goldenen Linien in der berechneten Fassung zeigen die vorgesehenen Übertragungen. Diese können bei einer ruhenden Mode stumm bleiben. Vergleiche **Netz** und **Gegenprobe**. Ein erneuter Klick auf **Nur Vorresonanz** erlaubt zusätzliche Anschläge wieder. Die eingestellte Vorresonanz bleibt erhalten.
3. **↓ Prägung** speichert Übergänge als JSON. **↑ Laden** setzt sie für neue Gesten fest. Die Datei enthält weder Rohklang noch Einstellungen des Instruments. Die Zeitwerte sind in Ticks gespeichert. Eine andere Schrittdauer dehnt oder staucht sie. Presetwahl und Reset lösen die Prägung. Für die mitgelieferte Gabelung.json erst Gabelung wählen und dann laden.

### Was die vier Aufnahmen trennen

`node context-bench.cjs build` erzeugt zwei Stereodateien aus den letzten drei Sekunden desselben Versuchs. Die Ausschnitte starten jeweils bei 0, 3,5 und gegebenenfalls 7 Sekunden. Alle vier Bedingungen verwenden denselben Verstärkungsfaktor und deaktivierte Rückmeldung. Für die Messwerte zählt der vollständige Achtsekundenlauf.

| Datei | Abschnitt | Bedingung | Auslösungen | Gelernte Anschläge | Übertragungen |
| --- | --- | --- | ---: | ---: | ---: |
| Gabelung-ABC.wav | A | Nur letzter Kontakt | 208 | 0 | 0 |
| | B | Kontaktpaar | 234 | 2 | 0 |
| | C | Kontaktpaar mit Vorresonanz | 234 | 2 | 2 |
| Nachklang-AD.wav | A | wie oben | 208 | 0 | 0 |
| | D | Nur Vorresonanz | 208 | 0 | 2 |

B unterscheidet sich ab 5,76 s von A. C unterscheidet sich schon ab 5,56 s von B. Das entspricht 0,76 und 0,56 s innerhalb der jeweiligen Ausschnitte. A und D sowie B und C haben paarweise dieselbe Auslösefolge. Mit aktiver Rückmeldung darf ein veränderter Klang später auch die Auslöser verändern. Ein messbarer Signalunterschied belegt noch keine hörbare Präferenz.

### Mechanismus und Grenzen

- **Gedächtnis.** Die zweite Tabelle in `memory.ts` ergänzt den aktuellen Ort um die vorherige Position und deren relative Bahn. Bei zu wenig Evidenz greift die einfachere Tabelle aus Versuch 03. Beide verwenden dieselben Schwellen. Die Probe „Nur letzter Kontakt“ schaltet ausschließlich den Zugriff auf Paare ab. Beim Lernen zählen externe Kontakte. Erwartete Kontakte dürfen weitere Antworten auslösen, trainieren die Tabellen aber nie. Bei mehreren gleichzeitigen Antworten werden alle Ankünfte vor der nächsten Terminvergabe gesichert.
- **Zeit.** Bei Paaren skaliert das Verhältnis des aktuellen zum gewichteten mittleren Eingangsabstand die gelernte Wartezeit. Das Verhältnis ist auf 0,5 bis 2 begrenzt. Tempofolge interpoliert zwischen fester und skalierter Dauer. Gerundet wird am Ende auf ganze Ticks. Bei 40 ms Schrittdauer wird aus dem gelernten Verhältnis 8/5 für drei Eingangsticks eine Antwort nach fünf Ticks.
- **Resonanz.** `exchange.ts` koppelt die komplexen Zustände entsprechender Eigenmoden mit einer Rotation. Die Phase folgt pro Sample der Frequenzdifferenz. Der gesamte Drehwinkel beträgt π/2 mal Vorresonanz, Vorhersagestärke und dem Produkt der beiden Modenformen an den Kontaktorten. Der Austausch allein erhält die Summe der quadrierten Zustandsbeträge bis auf Rundungsfehler. Dämpfung und externe Schläge verändern sie weiterhin. Das ist keine Aussage über die akustische Energie am Ausgang. Pro Tick gewinnt der stärkste Vorschlag. Ein neuer Vorschlag ersetzt den laufenden Austausch. Innerhalb derselben Bahn findet kein Austausch statt.
- **Validierung.** Die mitgelieferte JSON-Datei lernt nur aus den ersten vier vollständigen Gesten. Mit dieser eingefrorenen Tabelle prüft `memory.test.cjs` acht Drehungen × zwei Richtungen × drei Zeitabstände. Alle 48 Fälle erreichen den erwarteten Ort und Tick. Die einfachere Tabelle schweigt in allen 48 Fällen. Darunter sind auch die beiden trainierten Kombinationen. Vertauschte Enden ändern die Antwort. Eine unbekannte Ankunftsrichtung bleibt in diesem Versuch offen. Der Test prüft die programmierte Regel unter kontrollierten Bedingungen. Freies Spiel mit Positionsfehlern, unregelmäßigem Tempo oder überlappenden Gesten ist damit nicht bewertet.
- **Versuchsdisziplin.** Der Knopf „Prägung halten“ verwendet die gesamte aktuelle Berechnung. Ein erneuter Lauf mit derselben Geste kennt deshalb bereits ihre späteren Übergänge. Für einen unabhängigen Test zuerst ausschließlich Trainingsgesten einspielen, dann festhalten und neue Gesten spielen. Die biologische Inspiration betrifft die Architektur. Weder die Übergangstabelle noch die modale Rotation sind als biologische Mechanismen nachgewiesen.

## Weitere Spielversuche

Die erzeugte **Afferent.html** enthält den Synthesizer, den Worker und die Oberfläche. Mit einem aktuellen Browser öffnen. Wenn der Browser lokale Worklets blockiert, die Datei auf localhost bereitstellen. Keine externe Bibliothek wird beim Spielen geladen. Beginne mit geringer Abhörlautstärke.

1. **Ein Impuls** wählen, **Abspielen**. Ein einziger Befehl erzeugt eine umlaufende Textur. Erholung von 7 auf 8 stellen und erneut starten. Die Saiten klingen noch nach, doch es entstehen keine weiteren Auslösungen. Erholung 1 erzeugt durch Rückläufe eine dritte Verhaltensweise.
2. **Prisma** wählen. Zwischen Netz und der Gegenprobe **Ohne Rückmeldung** wechseln. Gleiche äußere Reize treffen auf denselben Satz Resonatoren. Im Netz hemmt Schwingungsenergie neue Kontakte. Vergleiche die Pausen und die Auslösungszahl. Teste 62 und 87 Prozent Kopplung.
3. **Glas** und **Kontaktorte vertauscht** wählen. In diesem Paar ändern sich ausschließlich die räumlichen Zuordnungen der Schläge im hörbaren Modell. Bei **Kollision** bewegen sich Fronten von beiden Enden aufeinander zu. Mit **Nur direkte Reize** bleiben die Kontakte an den beiden Enden übrig.
4. Über das Feld streichen oder mit den Tasten 1–8 spielen. Pfeil hoch und runter verschieben den Kontaktort. **Einspielen** zeichnet acht Sekunden lang die Reize auf. Stopp schließt früher ab. Der Live-Pegel ist separat geschützt. Der Vergleich berechnet beide Versionen neu aus der Geste, auf das Zeitraster gerundet. Ein Live-Klick kann dadurch einen Tick früher oder später erklingen. Parameteränderungen starten einen neuen Versuch.
5. Über **Audio** eine kurze lokale Datei wählen. Dekodiert wird die ganze Datei (bis 64 MB), ausgewertet werden die ersten 6,7 Sekunden der ersten zwei Kanäle. Energieanstiege lösen Reize aus. Ein geglättetes Verhältnis von Differenzenergie zu Signalenergie steuert die Zielrichtung. Der aktuelle Wert bestimmt die Kontaktposition. Das ist eine schnelle und eine langsame Sicht auf dasselbe Signal. Die Aufnahme wird weder hochgeladen noch beigemischt. **WAV** exportiert die gewählte Variante als 16-Bit-Stereo mit 44,1 kHz für den Import in Xensonar.

## Arbeitsteilung und Erkenntnisstatus

Die Untersuchung nutzte drei getrennte KI-Arbeitsaufträge und eine Integration. Das ist eine simulierte interdisziplinäre Zusammenarbeit. Es gab weder ein externes Fachgutachten noch eine Studie mit Versuchspersonen.

| Perspektive | Beitrag | Prüfschritt |
|---|---|---|
| Vergleichende Neurobiologie | Lokale Ausführung, flexible Rekrutierung, periphere Verbindungen | Trennung der beobachteten Aufgaben und Evidenzarten in [Literatur und Grenzen](LITERATUR.md) |
| Systemtheorie und Kognition | Erregbare Medien, Umlaufschwelle, Unterscheidbarkeit | Vorhersage gegen die echte Implementierung und verdecktes ABX |
| Akustik | Ortsabhängige Eigenmoden, mechanische Hemmung, räumliche Vertauschung | Knotentest, eingefrorene Auslösungen und Pegelabgleich |
| Codex · Integration | Echtzeitinstrument, Offline-Paare, Audioeingang und Gegenproben | TypeScript, automatisierte Tests, Chromium und WAV-Rundlauf |

Der Zugriff auf Primärartikel war durch HTTP 403 blockiert. Die Literaturzuordnung stammt aus Vorwissen, die Messergebnisse stammen aus dem Programm. Der wichtigste Befund für den Entwurf ist die lokale Ausführbarkeit einer längeren Bewegung. Acht Bahnen allein wären für dieses Prinzip bedeutungslos. Das Modell gibt einer Bahn einen eigenen zeitlichen Verlauf, auch nachdem der auslösende Reiz bereits vorbei ist.

## Modell und prüfbare Annahmen

**Steuerung.** Acht Bahnen tragen je 13 Orte. Direkte Kontakte adressieren einen Ort. Ein abstrakter Auftrag mit Zielwinkel θ wählt dagegen die Bahn mit maximalem Wert von cos(2πa/8 − θ) abzüglich einer lokalen Last. Ein gesperrter oder bereits reservierter Ort kostet 3, sonst gilt die sensorische Last. Die Kontrollbedingung „Feste Zuordnung“ entfernt diese Kosten. Die Zielrichtung wird von den Presets oder der Aufnahme vorgegeben. Kriechbewegung und Greifbewegung sind getrennte biologische Befunde. Ihre Kombination ist ein musikalisches Experiment.

**Lokale Dynamik.** Synchroner erregbarer Automat nach dem Prinzip von Greenberg und Hastings. Ein freier Ort feuert, wenn der stärkste eintreffende Reiz mindestens 0,5 + g L beträgt. Danach ist er R Schritte gesperrt. Die Stärke v wandert als 0,75 v + 0,232 zum linken und rechten Nachbarn. Von der Basis geht zusätzlich κ (0,8 + 0,2 v) an die nächste Basis im gerichteten Ring. Neue Signale werden erst beim nächsten Schritt weitergeleitet. Addition könnte einen Zusammenstoß lauter machen. Das Maximum saturiert die Überlagerung. Diese Topologie und sämtliche Zahlen sind musikalische Festlegungen.

**Mechanik.** Jede Bahn besitzt neun gedämpfte Eigenmoden. Ort j liegt bei x = (j + ½)/13. Eine Auslösung addiert v sin(π m x)/√m zur reellen Quadratur der Mode m. Ein Spektralfenster blendet zwischen 0,39 und 0,45 der Abtastrate aus. Die Modenfrequenz ist f₁ m √((1 + B m²)/(1 + B)). Die Grundfrequenzen stehen zu einem frei wählbaren Bezugston im Verhältnis 1, 3/2, 9/8, 7/4, 4/3, 2, 5/4 und 9/4. Die Skala ist eine hörästhetische Entscheidung. Abgriff bei 0,237 der Länge und konstante Stereoorte. Keine Samples, keine externe Musik, keine Tonleitererkennung.

**Geschlossener Kreis.** Zwischen zwei Schlägen wird jede komplexe Mode pro Audiosample mit exp(−ln(1000) (1 + 0,083 m²)/(T fₛ) + i 2π fₘ/fₛ) multipliziert. Vor jeder neuen Entscheidung wird E(x) = Σ sin²(π m x) |zₘ|² und L = E/(1 + E) berechnet. Das ist ein Näherungswert für lokale Schwingungsenergie ohne Phasenkreuzterme. Eine Änderung der Steifigkeit kann so über Interferenz auf spätere Auslösungen wirken. Die Größe g steuert die Hemmung. Es gibt keine positive Rückkopplung von Audiosamples. Es handelt sich auch um kein Lernverfahren.

## Messungen und Widerlegbarkeit

- Beim gerichteten Rückweg von acht Schritten ist der Startort wieder frei, falls R + 1 ≤ 8. Das gilt bei ausreichender Kopplung und ohne Hemmung. In der beidseitigen Bahn gibt es zusätzlich einen Rückweg der Länge zwei. Der erste Test mit R = 1 widerlegte deshalb die Annahme eines stets acht Schritte langen Umlaufs. Die überarbeitete Vorhersage unterscheidet diese Regime.
- „Ein Impuls“ bei 44,1 kHz und 8 Sekunden erzeugt bei R = 7 genau 1456 Auslösungen. Bei R = 8 sind es 104, genau eine pro Ort. Die Anzahl zählt Ereignisse vor der Tonerzeugung. Ein längerer Nachhall kann sie nicht erhöhen.
- Bei „Prisma“ und 62 % Kopplung erzeugen zwölf Befehle 793 Auslösungen. Beim Vertauschen der Kontaktorte bleibt die gesamte Feuerfolge identisch. Dafür läuft das ursprüngliche Modell als Sensorquelle weiter, während ein zweiter Resonator dieselben Impulse in permutierter Anordnung erhält. Ohne diesen zweiten Körper würde die veränderte Rückmeldung die Kontrolle verfälschen.
- Der Pegelabgleich skaliert beide Stereorenders auf denselben RMS, höchstens 0,085, bei maximal 0,85 Spitzenwert. Das garantiert keine subjektiv gleiche Lautheit. Die Kennzahl difference_db im Messskript ist 10 log₁₀(Σ Δx² / Σ x²), ein grober Helligkeitsindikator. Sie misst keinen ästhetischen Wert.
- Im ABX-Modus ist die Zuordnung von Netz und Gegenprobe verdeckt. X wird pro Durchgang zufällig neu gezogen. Der Nutzer antwortet nach Anspielen aller drei Signale. Aus acht unabhängigen Zufallsantworten sind im Mittel vier Treffer zu erwarten. Mindestens sieben Treffer haben unter reinem Raten die Wahrscheinlichkeit 9/256 für einen vorab festgelegten Durchlauf. Wiederholte Auswahl von Patches und Durchläufen macht diese Einzelwahrscheinlichkeit als Evidenz unbrauchbar. Keine Hörstudie wurde durchgeführt.

### Gegenprobe zur Rückwirkung des Klangs

Bei „Prisma“ blieben alle zwölf äußeren Aufträge und das Zeitraster gleich. Geändert wurde jeweils nur die Steifigkeit der Resonatoren. Im offenen Kreis lesen weder Zuteilung noch lokale Schwelle Schwingungsenergie.

| Steifigkeit | Netz mit Hemmung | Ohne Rückmeldung |
|---|---:|---:|
| 0 ‰ | 822 | 2184 |
| 1,6 ‰ | 793 | 2184 |
| 20 ‰ | 1291 | 2184 |

Zwischen 0 und 20 ‰ ändert sich im offenen Kreis der Klang. Das gesamte zeitliche Muster der Auslösungen bleibt dabei bitgleich. Im geschlossenen Kreis ändert sich bereits die Zahl der Ereignisse. Hier beeinflusst eine Eigenschaft, die man typischerweise als Klangfarbenparameter bedient, den Verlauf der Artikulation. Ein monotones Gesetz folgt daraus nicht. Die Werte hängen von Abtastrate, Phasenverlauf und Eingang ab.

## Reproduktion

Vom Repository-Stamm mit Node und den vorhandenen Entwicklungsabhängigkeiten ausführen.

```sh
npm ci --prefix tools/slim
cd research/afferent
../../tools/slim/node_modules/.bin/tsc -p .
node --test *.test.cjs
node context-bench.cjs build
node bench.cjs build
node build.cjs
python3 -m http.server 3171 --directory build --bind 127.0.0.1
```

Danach http://127.0.0.1:3171/Afferent.html öffnen. Für den optionalen Browsertest werden Playwright und Chromium benötigt. Nach dem Build im selben Verzeichnis mit `CHROMIUM=/usr/bin/chromium node browser.cjs` starten. Das Skript beantwortet alle ABX-Fragen automatisch mit A. Es prüft nur die Bedienlogik.

## Nächste Forschungsschritte

1. **Kognition.** Nach einer verblindeten Unterscheidungsprüfung getrennt fragen, ob Personen eine durchgehende Bewegung oder mehrere Stimmen hören. Tonhöhenabstände, Pegel und Ort unabhängig variieren. Die Hörer können räumliche Abfolge auch an Lautheitsmustern erkennen.
2. **Systemdynamik.** Verteilungen von Laufzeiten und Auslöseraten über Reizorte, Eingangspegel und Kopplung bestimmen. Der Unterschied zwischen einem zentralen Sequencer und dem Netz benötigt eine Gegenprobe mit einem Sequencer, der denselben Verlauf zunächst exakt nachspielt und dann auf eine unerwartete Störung reagieren muss.
3. **Instrumentenbau.** Die feste Verhältnisskala durch ein Live-Room-Raster ersetzen. Vor einer Integration die Rechenzeit auf Zielhardware und das Verhalten bei rückgekoppelten Mikrointervallen prüfen. Der derzeitige Exportweg führt über WAV. Kein Eingriff in Echtzeitpfade der Desktop-App.

## Versuch 02 · Was geschieht nach einer Störung?

**Prisma → Störung · fester Ablauf**. Zeit 2 s, Bahn 3, Ort 4, Stärke 1,75. Der Zusatzschlag trifft beide hörbaren Resonatoren unmittelbar nach den Auslöseentscheidungen des gerundeten Ticks. Für den festen Ablauf berechnet ein zweiter Körper ohne diesen Schlag die weiteren Entscheidungen. Diese parallele Rechnung liefert exakt die Sequenz, die ein vorab aufgezeichneter, ungestörter Ablauf hätte. Die Netzausgabe verwendet stattdessen ihren eigenen gestörten Zustand. Alle Parameter und äußeren Befehle bleiben gleich.

Beide Versionen teilen dieselbe Verstärkung. Das erhält den gemeinsamen Anfang, kann aber später zu Lautheitsunterschieden führen. Die Differenztaste spielt (Netz − fester Ablauf)/2, einschließlich der gemeinsamen Stille. Der WAV-Export bleibt beim vollständigen Netzsignal, wenn gerade die Differenz läuft.

Bei 44,1 kHz und der genannten Einstellung sind beide Stereosignale bis zur ersten abweichenden Auslösung bei 2,116 s samplegenau gleich. Beide zählen 793 Auslösungen. 92 binäre Ort-Zeit-Werte unterscheiden sich zwischen 2,116 und 4,187 s. Eine Verschiebung kann zwei solche Werte verändern. Der letzte Unterschied der Auslösungen ist kein Maß für das Ende des Nachhalls. Der Startfall wurde gezielt aus acht Bahnen gewählt. Sechs davon zeigten beim gleichen Schlag keine Änderung der Auslöseorte und -zeiten. Bahn 6 zeigte zwei abweichende Werte. Ohne Zusatzschlag oder mit abgeschalteter Rückmeldung muss das Differenzsignal stumm bleiben.

## Versuch 03 · Nachbild

**Nachbild → Ohne Assoziation**. Beim Abspielen lernt das Netz für acht Sekunden relative Beziehungen zwischen Eingaben. Drei vierschrittige Gesten beginnen auf unterschiedlichen Bahnen. Bei 4,56 und 6,08 Sekunden folgt jeweils nur der erste Kontakt. Bei 4,80 Sekunden erscheint die erste ergänzte Bewegung auf Bahn 7, Ort 8. Alle vorangegangenen Samples stimmen mit der Kontrollversion überein. Netz und Kontrolle erzeugen 263 bzw. 182 Auslösungen. Die zusätzlichen Wellen sind keine 81 voneinander unabhängigen Vorhersagen.

Zum Selberspielen zwei oder drei Mal dieselben Orte in derselben Reihenfolge mit kurzen Abständen berühren, dann allein den Anfang an einem entsprechenden Ort einer anderen Bahn spielen. Kurze Pausen unter etwa 750 ms werden mitgelernt. Ausprobieren mit den Tasten 1, 3, 5 und danach 2, 4, 6 bei unverändertem Kontaktort. Die Bahnverschiebung bezieht sich auf den Index im Ring. Sie ist keine musikalische Transposition um ein konstantes Frequenzverhältnis.

Die Basis in memory.ts ist eine kausale Übergangstabelle erster Ordnung. Versuch 04 erweitert sie um Kontaktpaare. Nur einzelne externe Kontaktaufträge bilden Trainingspaare. Verschiedene gleichzeitige Kontakte unterbrechen das Lernen einer Reihenfolge. Der Schlüssel besteht aus Startposition, relativer Bahnverschiebung modulo acht und Zielposition. Pro neuer Beobachtung werden die bisherigen Gewichte derselben Startposition mit 0,88 multipliziert. Eine Wiederholung braucht ein Gewicht von mindestens 1,6 und 60 % Anteil. Ihr Abstand entspricht dem gerundeten gewichteten Mittel. Bei freiem Kontakt und ausreichendem Antrieb lösen vorhergesagte Kontakte weitere Vorhersagen mit Faktor 0,87 aus, ohne sich selbst zu trainieren. Ein externer Kontakt am Fälligkeitstermin hat Vorrang. Pro Ziel steht nur ein Termin zur Verfügung, der jüngste Auftrag ersetzt den alten. Die Anzeige zählt aktive Vorhersagetermine, auch wenn am selben Ort eine natürliche Front eintrifft. Der Vergleich mit deaktivierter Tabelle misst den Gesamteffekt. Ohne fixierte Prägung beginnt jeder Durchgang mit leeren Tabellen. Die Tabelle ist eine technische Hypothese und keine Behauptung über Lernvorgänge eines bestimmten Tieres.

## Verdeckte externe Auswertung

Mit `node blind.cjs` entstehen unter build/01 ausschließlich neutrale Dateinamen mit Aufgabe, Eingaben, Ereignisdaten und zwölf WAV-Dateien. Nur diesen Ordner komprimiert einer frischen Sitzung ohne Repository, bisheriges Gespräch oder Dateipfade übergeben. Rangfolge und Vorhersage sichern. Erst dann build/02.md übergeben. Die Prognose nach Abschluss mit build/03.json abgleichen. Diese Datei bleibt bei der Versuchsleitung. Das Instrument selbst verrät über seine Hilfetexte und seinen Namen die Herkunft. Es gehört nicht zum Blindmaterial.

Auflösung für die Versuchsleitung, vorab nicht mitgeben. 01 und 02 verwenden die Erholung 7 und 8. 03 nutzt den festen Ablauf, 04 das gestörte Netz. 05 lernt, 06 lernt nicht. 07 vertauscht die Positionen, 08 verwendet die ursprüngliche Zuordnung. 09 kennt den letzten Kontakt, 10 zusätzlich den Vorgänger. Bei 11 ist nur die Vorresonanz aktiv, bei 12 ist auch sie aus. Die CSV-Dateien 11 und 12 sind identisch. Ohne externen Vergleich ist die Richtung einer Vertauschung nicht zwangsläufig identifizierbar. Der Aufbau prüft Assoziationen und Erklärungsqualität. Eine korrekte Vermutung zum biologischen Vorbild beweist weder dessen Einzigartigkeit noch die biologische Gültigkeit. Ein stärkerer Test variiert die Zahl der Bahnen und verwendet unabhängige Vergleichsarchitekturen.

### Übergabe an die nächste Session

- Claude kann die Trennschärfe bei abweichenden Kontaktorten, ungleichen Häufigkeiten beider Enden und kurzen Pausen prüfen. Vorab Fehlerraten für falsche Antworten und unterlassene Antworten getrennt definieren. Dieselben Eingaben mit und ohne Paargedächtnis verwenden.
- Gemini kann für Versuch 04 die Wahrnehmbarkeit der Vorresonanz mit einer gleich starken räumlichen Überblendung vergleichen. Gleiche Ereignisse und eine unabhängige Pegelkontrolle beibehalten. Auch Fälle mit bereits schwingender Zielbahn testen.
- Codex kann die Treue zwischen Live-Spiel und gerasterter Nachberechnung bei 44,1 und 48 kHz messen. Danach alternative Stimmungen aus dem Live Room als optionale Frequenzverhältnisse testen. Die Desktop-Audiowege bleiben bis zur gesonderten Integration unberührt.
