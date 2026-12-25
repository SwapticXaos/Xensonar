# READ NEXT – Spectral Forge Donor F2.1

5. Oktober 2026. Basis: R20 P1.2 / Donor F1 / Cecilia C1.1. Dieser Zweig enthält keine P2-Entrophon-Änderungen. Der Patch ist ein erster zusammenhängender Produktversuch, nicht nur eine Discovery-Ablation.

## Ergebnis und Gestaltungsvertrag

**Carrier führt, Donor liefert Klangstruktur.** Tonhöhe, Verlauf, Dauer, Einsatz, Pause und gezeichnete Dynamik bleiben bei der Figur. Eine lange Linie bleibt gehalten, auch mit einem abklingenden Donor. Ein gezeichnetes Ausfaden wirkt weiterhin. Die Donor-Quellhüllkurve wird im Figurenweg nicht pauschal eingeschaltet.

F2.1 verbessert die spektrale Analyse, die tatsächlich übertragbare Teiltonkapazität und die Beschaffenheit des Restklangs. Es gibt zusätzlich eine echte Registerwahl im Donor-Hörbereich. Das vorangegangene Leiserstellen des Cecilia-Hauchpresets hat dessen falsche Geräuschqualität nicht repariert. Dieser Patch setzt deshalb im Donor-Modell selbst an. Der feste Cecilia-Hauchgenerator wurde hier nicht zusätzlich umgebaut; der C1.1-Stand ist als Basis erhalten.

Arbeitsgrundlagen: die vollständig gelesene `Spectral_Forge_Donor_F2_Discovery.md`, das `READ NEXT – Schwarmdeuter Brainstorming für Carrier-Donor, Spectral Forge.md`, der daraus entwickelte Patchplan sowie die anschließende Nutzerpräzisierung zur Carrier-Dominanz. Die früheren perspektivischen Discovery-/Prisma-/Router-Überlegungen sind Kontext, keine unabhängigen Audit-Stimmen. Es wurden keine weiteren Agenten eingesetzt.

## Was tatsächlich geändert wurde

### 1. Unabhängige Peak-Beobachtung und F0-Verfeinerung

Der Analyzer misst bis zu 40 getrennte relevante Spektralpeaks pro lokalem Fenster. Die Frequenzen stammen aus der FFT, nicht aus einem vorher angenommenen `h × f0`. Zeropadding verbessert die numerische Peakinterpolation; es erzeugt keine neue physikalische Fensterauflösung.

Die grobe Autokorrelationsschätzung wird gegen nahe Grundtonkandidaten geprüft, die mit mehreren gemessenen Peaks zusammenpassen. Ein hoher Teilton allein entscheidet seine Teiltonnummer nicht; niedrigere Komponenten helfen bei der Zuordnung. Der Suchbereich ist begrenzt auf etwa ±3 Prozent um die grobe Schätzung, mit maximal 128 harmonischen Nummern. Das ist eine lokale Reparatur, noch kein universeller Pitchtracker oder eine vollständige Mehrtonanalyse.

Wenn breitbandiger Restklang die erste Periodensuche verhindert, wird zusätzlich ein tiefpassgefiltertes Fenster für die Periodensuche benutzt. Die anschließende Prüfung der tatsächlichen harmonischen Ausrichtung bleibt erhalten; eine gefundene periodische Vermutung allein reicht nicht zur Zuweisung des harmonischen Renderers.

### 2. Analyse und Wiedergabe decken gemeinsam 128 Teiltöne ab

Der vorherige 64er-Deckel ist auf 128 angehoben. Zugleich wächst die Wavetable von 512 auf 2048 Samples, die Registertabellen liegen auf Viertel-Halbton-Schritten, und die bestehenden Nyquist-Taper bleiben aktiv. Die feinere Registerauflösung verringert die Verzerrung steiler Resonanzgewichte beim Interpolieren auch nahe der Originaltonhöhe.

Die Sinus-/Kosinusbasis wird erst im kalten Donor-Render vorbereitet und dann unverändert wiederverwendet. Der lokale Tabellen-Cache bleibt begrenzt: 384 Tabellen à 2049 Float32-Samples entsprechen ungefähr 3 MiB; dazu kommen die etwa 2 MiB der gemeinsamen Basis und begrenzte Stimmenreferenzen. Es entstehen keine AudioNodes pro Teilton und kein neuer Live-Effektbaum.

Der Kapazitätsschritt wäre allein nicht ausreichend gewesen. Die kontrollierte tiefe Probe zeigt erst zusammen mit der F0-Verfeinerung und dem besseren Renderer die Wiederkehr des hohen charakteristischen Teiltons.

### 3. Restklang wird durch Rekonstruktion/Subtraktion gemessen

Der Analyzer rekonstruiert seine tatsächlich gespeicherten periodischen Sinusanteile im lokalen Fenster und zieht sie vom Audiosignal ab. Der Rest wird separat spektral gemessen. Damit ersetzt F2.1 die vorherige pauschale Ausschlussmaske um alle F0-Vielfachen, die auch ungespeicherte hohe harmonische Energie entfernen konnte.

Pro Frame wird ein Restklangprofil mit 96 logarithmischen Frequenzstützstellen gespeichert, als Amplitudendichte auf einer absoluten Hz-Achse. Resonante Maxima, Täler und unterschiedliche Geräuschfarben können damit wesentlich genauer beschrieben werden als mit dem bisherigen 8-Band-Signal und seinen überlappenden Einpolfiltern. Die ursprünglichen groben Felder bleiben für kompatible alte Modelle vorhanden.

Bei der Wiedergabe werden neue deterministische Zufallsphasen mit diesem gemessenen Profil geformt. Kurze inverse-FFT-Texturen überlappen weich. Jede Stimme besitzt ihre eigene Folge. Es wird kein Ausschnitt der Donor-Aufnahme abgespielt und kein Originalsample endlos geloopt. Die Komposition der Quelle wird dadurch nicht als zweite Aufnahme hinter die Figur gelegt.

Ein diffuser unvoiced Donor ohne maßgeblichen Modalanteil benutzt ebenfalls das feinere gemessene Profil, dort als gewichtete statische Textur. Der modale Fallback bleibt getrennt, damit seine bereits gespielten Resonanzen nicht nochmals als zufallsphasiger Restkörper dupliziert werden.

### 4. Geräuschbewegung innerhalb des Stimmzyklus wird aus der Quelle gelernt

Bei hinreichend verlässlichen periodischen Frames mit messbarem Restanteil wird die residuale Energie nach ihrer Lage innerhalb des Grundtonzyklus gesammelt. Daraus entsteht ein auf RMS eins kalibrierter, begrenzter Verlauf mit 16 Phasenstützstellen. In der Figurenwiedergabe folgt dieser Verlauf der jeweiligen **Carrier-Stimme** und ihrer Zieltonhöhe.

Das ist ein erster Weg, eine gemessene Eigenschaft des Hauchkörpers zu übertragen, statt generell denselben Öffnungs-/Rauschgenerator zu behaupten. Die spektrale Farbe stammt vom Donor, die zyklische Zuordnung wird an dessen periodischem Körper gemessen, und die neue Tonhöhe stammt vom Carrier.

Diese Darstellung erfasst noch nicht sämtliche Arten von Geräuschtextur: langsame, unregelmäßige oder impulsartige Vorgänge brauchen zusätzliche Informationen. Die Gesamtmenge des aperiodischen Anteils benutzt weiterhin die bisherige heuristische skalare Schätzung. Bandweise Aperiodizität und eine vollständig validierte Trennung von Restfehler und tatsächlichem Geräusch sind noch offen.

### 5. Registerverhalten ist hörbar wählbar

Im Donor-Vergleichsbereich unter Original / Modell / +7 / Figur steht bei einem verwendbaren harmonischen Body die Auswahl **Register**:

| Wahl | Wirkung |
| --- | --- |
| Resonanzen halten | Bewahrt die bisherige stimmkompatible Behandlung der absoluten Resonanzhülle. |
| Obertöne mitführen | Behält die Gewichte der harmonischen Nummern beim Transponieren bei. |

Der erste Modus bleibt Standard. Die Wahl ist keine automatische Instrument-/Sprecherklassifikation. Ein einzelner stationärer Ton liefert nicht immer genug Information, um die richtige Registerphysik festzustellen.

Ein Wechsel stoppt die vorherige Wiedergabe, macht ausstehende Rendergenerationen ungültig und erzeugt eine neue Modellinstanz. Die im Vorbereitungscache gespeicherte Analyse wird nicht mutiert. Der alte Spektral-Prozentwert wird nach einem Wechsel entfernt, statt eine für die vorherige Einstellung berechnete Bewertung anzuzeigen.

Wichtiges Wiring: Der ausgewählte vorbereitete Körper wird jetzt ausdrücklich bis durch AudioEngine und CarrierDonorBodyRenderer gereicht. Modell-Hörprobe, Figur und WAV-Export lesen damit dieselbe gewählte Registervariante. Ein neues UI-Feld nur an der Modellprobe hätte die frühere Unwirksamkeit von Reglern auf die Figur wiederholt.

Die Registerwahl gehört momentan zum aktuellen Donor-Arbeitszustand. Sie ist kein bereits dauerhaft gespeichertes Instrumentenpreset; die bestehende Donor-PCM/Model-Lease wird weiterhin nach Quellenwechsel bzw. erneuter Extraktion neu aufgebaut.

### 6. Ereignisauswahl zählt Dauer einmal

Die Auswahl innerhalb der Maske nutzt nun integrierte Sampleenergie: Block-RMS² multipliziert mit der jeweiligen Blocklänge. Die zusätzliche Multiplikation mit der gesamten Ereignisdauer ist entfernt. Dadurch gewinnt in der Discovery-Probe das kurze stärkere Ereignis gegenüber dem wesentlich längeren leiseren Ereignis. Die bestehende Anzeige mehrerer Klangkörper bleibt erhalten.

Das ist eine benannte Energiepolitik, keine Behauptung, dass immer der musikalisch beste oder stabilste Ton gewählt wird. Original und Modell verwenden dieselbe gewählte Passage und denselben ausgewählten Kanal.

## Belege und Grenzen der Hörproben

Die neuen Prüfungen führen die tatsächlichen TypeScript-Module aus. Kontrollierte Quellen sind ausdrücklich synthetisch. Ihre Ergebnisse belegen Mechanismen; die Wiedererkennbarkeit realer Instrumente oder einer bestimmten Person entscheidet der folgende Hörtest.

| Kontrollprobe | Vorher / Quelle | F2.1 |
| --- | --- | --- |
| 80-Hz-Körper mit prägendem 6400-Hz-Teilton; lokale neue F2-Probe | Quelle: hoher Teilton / Grundton = 0,6000. C1.1/F1: ca. 0,000770. | Native F0 ca. 79,999995 Hz; Verhältnis ca. 0,591863; Body-V3-Route ohne bekannten Oracle-F0. |
| Abklingender Donor unter langer konstant gemalter Stimme | Aufnahme klingt ab; Carrier fordert Halten. | Später/früher-RMS ca. 0,9968; gezeichnetes Ausfaden und Nullpausen bleiben wirksam. |
| Resonant geformte zyklische Geräuschquelle | Zyklischer Varianzkontrast der Quelle ca. 4,47; bisheriger Figurenweg ca. 1,38. | Kontrast ca. 3,76: deutlicher Teil der gemessenen Geräuschbewegung erreicht die Figur. |
| Zwei Registervarianten auf 400-Hz-Carrier | Quelle hat prägendes Gewicht beim 5. Teilton. | Obertöne mitführen: stärkste Komponente 2000 Hz. Resonanzvariante verändert das Profil tatsächlich. Kein universeller Gewinner. |
| Native Browser-Figur und Export mit gewähltem Register | Echte WebAudio-Wiedergabe bei 44,1 kHz, 8,8889 s Carrier. | Registerwechsel verändert +7 und Figur; Rückkehr stellt gleiche Samples her. WAV stimmt mit Figuren-PCM überein: maximal 0 PCM-Einheiten Fehler. |

Die erste Zeile verwendet die neue F2-Kontrollquelle mit tiefen Gewichten 1 / 0,3 / 0,2. Die ursprüngliche Discovery hatte 1 / 0,5 / 0,25. Die Werte werden nicht als exakt identische A/B-Probe vermischt.

Bestanden: strikte DSP-Typprüfung, bestehende F1-Resynthese-Prüfung einschließlich Register, Glissando, Polyphonie, Pausen, Transposition, Stereo/Ereigniswahl, Modal-/Noise-Fallback und 44,1/48-kHz-Fälle; Identity-Adaptervertrag; 25 bestehende Lifecycle-Szenarien; neue F2-Kontrollprüfungen; Donor/Carrier-Micro-Typprüfung; Cecilia-DSP-/Reglerprüfung; Singlefile-Build. Native Browserprüfungen decken Import, Extraktion, Figurenmalen, Hörvergleich, Stop, Registerwahl, Cache-Isolation und Export ab. Keine unbehandelten Browserfehler in diesen Prüfungen.

Dies ist keine Behauptung, die gesamte historische Runtime-Testsammlung sei neu bestanden. Alte Tests mit behaupteter numerischer Identität zu früheren 512er-Renderern sind kein Ziel dieses klangverändernden Patches. Vorhandene relevante musikalische Verträge werden durch die genannten aktuellen Prüfungen geschützt.

## Der zuvor bevorzugte P1.2-Vokal bleibt im Vergleich

Aus dem bereits verwendeten `Spectral_Forge_Donor_F1_Hoervergleich.html` wurden Original, P1.2-Modell und F1-Modell der Passage **Vokal mit Vibrato · Rekonstruktion** übernommen. Die dort eingebettete WAV enthält drei 0,65-s-Wiedergaben mit 0,12-s-Pausen. F2.1 analysiert den daraus gewählten Originalkörper und rekonstruiert ihn mit seinem echten neuen Renderer; die Hörseite wiederholt diesen Render genauso dreimal.

Für den F2-Eingang wird die vorhandene 16-Bit-Original-WAV dekodiert. Das ist die tatsächlich verfügbare Exportquelle, nicht eine behauptete Wiederherstellung der früheren Float32-Eingabe. Die ursprünglichen P1.2- und F1-Vergleichsclips werden unverändert übernommen, abgesehen von einer einmaligen Lautheitskalibrierung der gesamten Hörclips auf der neuen Vergleichsseite. Keine fensterweise Normalisierung, die Artikulation verschleiert.

Der neue Vergleich enthält zusätzlich die hohen Teiltöne, eine kontrolliert geformte Hauchtextur, Carrier-Halten/Ausfaden/Staccato und die beiden Registervarianten. Er ersetzt den eigenen Donor-Test in der App nicht.

## Anschluss an den Schwarmansatz

F2.1 implementiert noch keinen Schwarmdeuter und keinen Legacy-Effektport. Es schafft aber einen entscheidenden Anschluss: `spectralPeaks` sind erstmals im Body unabhängige gemessene Beobachtungen. Darauf kann ein späterer relationaler Prototyp tatsächlich fragen, welche Linien gemeinsam F0 folgen, welche Resonanzregionen bestehen und welche Zustände wiederkehren. Aus den vorher allein gespeicherten `h × f0`-Positionen wäre diese Unterscheidung tautologisch gewesen.

Ein Zustandsfeld soll später Carrier-Gesten mit passenden Donor-Klangzuständen verbinden: Anschlagfarbe zu Anschlag, tragfähiger Körper zu langer Linie, Ausklangfarbe zu gezeichnetem Ausfaden. Die globale Samplehüllkurve bleibt dabei Quellbeobachtung. Sie ist kein zweiter Kompositionsauftrag neben dem Carrier.

Die nächstliegenden Anschlussarbeiten hängen vom Hörurteil ab:

1. **Bandweise Aperiodizität und Geräuschmenge:** gegen echte normale/luftige Stimme prüfen; Restfehler und tatsächlichen stochastischen Anteil deutlicher trennen. Eine gute Textur darf nicht mit falscher Dosierung oder Rest-Pitch vermischt werden.
2. **Tragfähige Haltezustände:** geeignete Körperregionen stabil auswählen; bei rein abklingenden Quellen die synthetische Verlängerung klanglich gestalten, ohne Carrier-Dauer/Pegel zu überschreiben.
3. **Geste-zu-Zustand-Matching:** vorhandene Carrier-Ankermerkmale ausdrücklich bis in den aktiven Renderplan führen. Kurze Dauer, harter Anschlag und gezeichnetes Ausfaden unterscheiden.
4. **Relationale Peak-/Zustandsdiagnostik:** gegen einfache zeitliche Segmentierung prüfen. Nur zusätzliche Information bzw. hörbar treue Kompression rechtfertigt den größeren Schwarmzweig.
5. **Portables Timbre-Instrument:** vorbereiteten Körper, Registervertrag und Auswahlprovenienz ausdrücklich versioniert speichern/wiederherstellen. Der aktuelle Donor-Arbeitszustand ist noch kein solches Projektartefakt.

## Technische Referenz und Dateien

[WORLD, offizielles Repository](https://github.com/mmorise/World) trennt F0, spektrale Hülle und Aperiodizität. [Serra/Smith 1990, Music Technology Group](https://mtg.upf.edu/node/251) beschreibt zeitveränderliche Sinusanteile und stochastisches Residuum. Diese Primärquellen wurden am 5. Oktober 2026 geprüft. F2.1 ist eine eigene begrenzte Umsetzung entsprechender Trennprinzipien plus Carrier-Vertrag und gemessener Restklang-Phasenstruktur; WORLD oder ein neuronales Voice-Cloning-Modell sind nicht eingebunden.

Die Übergabe enthält die testbare CORE.html, den vollständigen SOURCE-Stand, einen Patch **gegen Cecilia C1.1**, die Hörvergleichsseite und ein Nachweispaket. Für einen späteren Merge sind die neuen Donor-Dateien, die Typ-/Cache-Erweiterungen und die Weitergabe des ausgewählten Modells relevant. P2-/Live-Instrument-Arbeiten bleiben ein anderer Zweig.

Reproduktion im Quellstand: `npm ci`, `npm run test:spectralforge-donor:f1`, `npm run test:spectralforge-donor:f2`, `npm run test:spectralforge-cecilia:c1`, `npm run typecheck:micro:l3lab-spectral-donor-carrier`, `npm run build:core-singlefile`. Browserprüfungen akzeptieren HTML-, Chromium- und Playwright-Pfade. Die neuen F2-Prüfungen besitzen Optionen für Baseline, Referenz-WAV und Ausgabeordner.

**Nächster Hörtest:** eigenes Audio im Raw-Audio-Bereich laden, eine geeignete Passage auswählen, Timbre neu extrahieren, Original / Modell / +7 / Figur vergleichen. Bei Tonhöhenwechsel beide Registervarianten anhören. Derselbe Donor auf langer Linie, gemaltem Ausfaden und kurzen getrennten Noten prüft die Carrier-Dominanz. Rückmeldung zu Körpererkennbarkeit, Geräuschzugehörigkeit und Register getrennt auswerten.
