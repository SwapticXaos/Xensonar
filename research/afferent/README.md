# Afferent · Xensonar Research 01

**Kann ein Klangkörper die zeitliche Gestalt seiner eigenen Anregung mitbestimmen?** Afferent ist ein spielbarer TypeScript-Versuch auf dem Kollaborationsbranch. Er läuft separat vom Wave Editor. Das frühere A→A′-Experiment stellte die Frage nach der Übertragbarkeit einer Beziehung. Hier wird die Beziehung zwischen Bewegung, Kontaktort und Klang in einem geschlossenen Kreis erzeugt. Die Signalkette ist neu.

## Sofort ausprobieren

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
node --test experiment.test.cjs
node bench.cjs build
node build.cjs
python3 -m http.server 3171 --directory build --bind 127.0.0.1
```

Danach http://127.0.0.1:3171/Afferent.html öffnen. Für den optionalen Browsertest werden Playwright und Chromium benötigt. Nach dem Build im selben Verzeichnis mit `CHROMIUM=/usr/bin/chromium node browser.cjs` starten. Das Skript beantwortet alle ABX-Fragen automatisch mit A. Es prüft nur die Bedienlogik.

## Nächste Forschungsschritte

1. **Kognition.** Nach einer verblindeten Unterscheidungsprüfung getrennt fragen, ob Personen eine durchgehende Bewegung oder mehrere Stimmen hören. Tonhöhenabstände, Pegel und Ort unabhängig variieren. Die Hörer können räumliche Abfolge auch an Lautheitsmustern erkennen.
2. **Systemdynamik.** Verteilungen von Laufzeiten und Auslöseraten über Reizorte, Eingangspegel und Kopplung bestimmen. Der Unterschied zwischen einem zentralen Sequencer und dem Netz benötigt eine Gegenprobe mit einem Sequencer, der denselben Verlauf zunächst exakt nachspielt und dann auf eine unerwartete Störung reagieren muss.
3. **Instrumentenbau.** Die feste Verhältnisskala durch ein Live-Room-Raster ersetzen. Vor einer Integration die Rechenzeit auf Zielhardware und das Verhalten bei rückgekoppelten Mikrointervallen prüfen. Der derzeitige Exportweg führt über WAV. Kein Eingriff in Echtzeitpfade der Desktop-App.
