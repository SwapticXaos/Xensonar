# READ NEXT – Spectral Forge Donor F3 Hybrid

5. Oktober 2026. Arbeitsbasis: R20 P1.2 / Donor F1 / Cecilia C1.1 / Donor F2.1. Dieser Stand enthält keine P2-Entrophon-Arbeit. Der kumulative Patch beginnt bei Cecilia C1.1; ein zweiter Patch enthält nur die Änderungen seit Donor F2.1.

## Auslöser und Ergebnis

Das Nutzerurteil zu F2.1 war eindeutig: „Piepsen und rauschen“, unter dem Niveau der anderen Hörpfade. Die bestandenen kontrollierten DSP-Prüfungen hatten keinen hinreichend erkennbaren Klangkörper geliefert. Das frühere Leiserstellen eines falschen Hauchgenerators war ebenfalls keine Lösung. Die neue Anregung: granulare Sample-Erhaltung mit synthetischer Glättung und sauberer Carrier-Führung.

**F3 ändert deshalb die aktive Repräsentation.** Der neue Standard-Klangweg „Originalkörper · Hybrid“ bewahrt kurze Abschnitte der tatsächlichen Donor-Wellenform. Das umfasst die zusammenhängende Periodenform, relative Phasen, Resonanzantworten, vorhandene Luft-/Geräuschanteile und feine Variation. Es gibt in diesem Renderer keinen zusätzlichen Weiß-/Rosa-Rauschgenerator und keine Beimischung des F2-Synthesizers.

Die Klangsegmente werden auf den Synthesezeitpunkten der Carrier-Stimmen angeordnet, weich überlappt, lokal vom Quellpegel entkoppelt und gegebenenfalls bandbegrenzt resampelt. Die synthetische Seite ist hier die neue Anregungsordnung, Interpolation, Fensterung und Überblendung des erhaltenen Materials. Es ist keine weitere Sinus-plus-Rauschen-Rekonstruktion.

Auch eine sehr kurze gemalte Pause trennt die Grain-Antworten der beiden Noten; ein früherer Grain darf auf der anderen Seite nicht wieder hörbar werden. In der nativen Originalkörper-Probe werden Frames mit unsicherem analytischem F0 nicht ausgeblendet: Eine fehlende Tonhöhenschätzung ist kein Beleg für Stille in der Aufnahme.

Das ist ein testbarer hybrider Produktversuch, kein abgeschlossenes Voice-Cloning-System. Ob der neue Klangkörper auch bei den eigenen Donors und größeren Tonhöhenänderungen überzeugend bleibt, entscheidet der Hörtest. Der feste Cecilia-Generator und seine Regler wurden in dieser Runde nicht verändert.

## Zuständigkeiten

| Dimension | F3-Verhalten |
| --- | --- |
| Carrier-Tonhöhe / Glissando | Legt die Synthesezeitpunkte jeder periodischen Stimme fest. Originale Donor-F0 dient der Zuordnung der Quellsegmente, nicht als nachgespielte Melodie. |
| Carrier-Dauer / Staccato / Pause | Die Stimme folgt den gezeichneten Zellen. Stille Zellen bleiben exakt null; die Seiten der gezeichneten Grenzen erhalten den bestehenden kurzen Fade. |
| Carrier-Lautstärke / Ausfaden | Wirkt auf den neuen Klangkörper. Der lokale Donor-RMS wird für den Figurenweg entfernt, seine Aufnahmehüllkurve nicht multipliziert. |
| Donor-Klangkörper | Liefert die erhaltene Wellenform und deren Variation, einschließlich des bereits darin enthaltenen Geräuschanteils. |
| Donor-Anschlagfarbe | Die erste kurze Quellregion kann einen Carrier-Einsatz informieren. Ein vollständiges Geste-zu-Zustand-Matching ist noch nicht implementiert. |
| Donor-Ausklang | Wird bei einer langen Carrier-Linie durch eine ausreichend kräftige Körperregion ersetzt. Gezeichnetes Ausfaden bleibt wirksam. |
| Reines unvoiced Material | Liefert eine erhaltene Geräuschtextur mit Zeit-/Pegel-Führung. F3 erfindet daraus keinen periodischen Grundton. |
| Inharmonischer/modaler Körper | Verwendet überlappte Originalsegmente mit gemeinsamem Registerversatz. Seine vorhandenen Resonanzen werden zusammen bewegt; F3 zerlegt ihn nicht in ein neu gelerntes Einzelinstrument. |

## Vorbereitung des Klangkörpers

Der bisherige Analyzer wählt weiterhin denselben zusammenhängenden Klangkörper und denselben maßgeblichen Kanal innerhalb der Maske. Der Hybrid-Lease kopiert **genau diesen Ausschnitt**. Es wird kein anderer Bereich aus der Datei als versteckte Referenz benutzt.

Die Vorbereitung entfernt DC, misst eine lokale RMS-Kurve und verfolgt bei einem ausreichend periodischen Körper konsistente Pulszentren. Eine tieffrequente Phasebeobachtung und die vorhandene lokale F0-Vermutung führen die Suche; jeder weitere Marker bleibt in einem begrenzten Abstand zum vorhergesagten nächsten Zyklus. Die tatsächlichen Markerabstände liefern anschließend die Hybrid-Referenztonhöhe. Dadurch wurde in der realen Trompetenprobe der bisherige Body-Referenzwert von etwa 326,9 Hz durch einen gemessenen Pulswert von etwa 349,25 Hz ersetzt.

Die Halteregion wird aus ausreichend kräftigen, bei periodischen Quellen verlässlich stimmhaften Frames nach dem Beginn gewählt. Sie wandert durch eine Körperregion statt durch die immer leisere letzte Aufnahmephase. Nahe Stille wird nicht unbegrenzt durch inverse Pegelkalibrierung verstärkt. Ein phasenbezogener Ausschnitt kann mehrfach benutzt werden; seine Auswahl bewegt sich durch den aufgenommenen Körper. Dies ist granulare Instrumentbildung und keine Wiedergabe der gesamten aufgenommenen Phrase unter einer zweiten Komposition.

Der Lease ist auf **acht Sekunden pro ausgewähltem Klangkörper** begrenzt. Ein längerer Körper wird nicht stillschweigend beschnitten: Der Spektralweg bleibt aktiv, und die UI empfiehlt eine kürzere Passage für Hybrid. Die Bank ist in der aktuellen Donor-Sitzung vorhanden; sie wird noch nicht als portables Timbre-Instrument im Projekt gespeichert. Ein neuer Quellen-/Maskenstand erfordert weiterhin neue Vorbereitung.

## Register und Klangweg sind tatsächlich wirksam

Im bestehenden Donor-Vergleich gibt es nun eine Auswahl **Klangweg**:

- **Originalkörper · Hybrid:** neuer Standard bei einer vorbereitbaren Passage; bewahrt das gemessene Klangmaterial.
- **Spektral · F2:** der vorherige Analyzer/Renderer bleibt zum direkten A/B erhalten.

Im periodischen Hybrid gibt es zwei Registerverträge:

- **Resonanzen halten:** Quellsegmente werden zeitlich weitgehend unverändert in die neue Anregungsordnung gesetzt. Obertonreiche Quellen behalten längere Resonanzantworten. Sehr einfache, nur schwach mit Obertönen besetzte Quellen benutzen eine kürzere adaptive Fensterung, damit große Tonhöhenwechsel nicht ihre einzige Komponente auslöschen.
- **Obertöne mitführen:** Quellsegmente werden auf das Verhältnis von neuer und gemessener lokaler Tonhöhe resampelt. Dabei bewegen sich im Hybrid auch Resonanzen und Geräuschfarbe mit dem Klangkörper. Das kann den Samplecharakter gut bewahren, verändert aber die absolute Resonanzlage.

Ein Methoden- oder Registerwechsel stoppt die vorherige Wiedergabe und macht ausstehende Rendergenerationen ungültig. Der gemeinsame Vorbereitungscache wird nicht mutiert. Figur, Modell-/+7-Probe und WAV-Export benutzen denselben gewählten Modellstand. Die native Browserprüfung zeigt unterschiedliche PCM für die Methoden und Register, reproduzierbare Rückkehr und einen WAV-Export mit **null PCM-Einheiten Abweichung** zur gewählten Hybrid-Figur.

Der Hybrid zeigt keinen „Spektral: 100 %“-Erfolgswert an. Nahe Identität bei einer samplebewahrenden nativen Überlappung ist zu erwarten und bewertet weder die erlebte Qualität einer Transposition noch die Erkennbarkeit einer bestimmten Stimme.

## Reale Aufnahmen statt allein synthetischer Quellen

Für diese Runde wurden vier frei verfügbare reale Aufnahmen aus dem offiziellen librosa-Beispieldatenbestand verwendet. Die kurzen Körper wurden vor dem F2/F3-Vergleich anhand von brauchbarem Pegel, Periodizität und geringer lokaler Tonhöhenbewegung gewählt. Die Auswahl optimiert nicht nach dem F3-Ergebnis.

| Körper | Ausschnitt im Quelldokument | Pulsreferenz F3 | Gemessener Carrier / Carrier +7 |
| --- | --- | --- | --- |
| Garth Comira, Sprache | 11,68–11,93 s | ca. 78,89 Hz | ca. 79,13 / 118,43 Hz |
| Anders Lankford, Sprache | 10,72–10,97 s | ca. 160,14 Hz | ca. 159,32 / 239,68 Hz |
| Heather Barnett, Sprache | 6,92–7,17 s | ca. 266,64 Hz | ca. 266,61 / 399,53 Hz |
| Mihai Sorohan, Trompete | 2,72–2,97 s | ca. 349,25 Hz | ca. 349,33 / 523,16 Hz |

Die native Wellenformkorrelation liegt bei diesen Körpern ungefähr zwischen 0,9985 und 0,9999. Das beschreibt die Erhaltung des Eingangssignals im nativen Rekonstruktionsweg. **Es ist keine Qualitätsbewertung der gemalten Figur.** Die Hörseite enthält deshalb vor allem F2/F3-Haltetöne bei demselben 220-Hz-Carrier und eine gemeinsame mehrteilige Carrier-Melodie, dazu die beiden Registerbehandlungen. Diese Proben erlauben das entscheidende Urteil über Klangidentität beim neuen musikalischen Auftrag.

Die gemeinsame Carrier-Melodie dauert 3,2 Sekunden und enthält 220 / 277,18 / 329,63 / 246,94 Hz mit getrennten Einsätzen. Der Renderplan liegt im Nachweispaket. Alle vier Donors spielen **dieselben** Tonhöhen, Dauern und Gainkurven. Die Quellkörper sind unterschiedlich; ihr Originalpitch wird in diesem Figurenvergleich nicht übernommen.

Die zuvor bevorzugte P1.2-Vokalrekonstruktion aus dem F1-Hörvergleich ist zusätzlich erhalten. Der neue Hybrid rekonstruiert den damals exportierten Originalkörper; die Hörseite stellt Original, P1.2, F2.1 und F3 mit derselben dreifachen Wiederholung gegenüber. Der F3-Eingang stammt aus der verfügbaren 16-Bit-Original-WAV, nicht aus einer behaupteten Wiederherstellung früherer Float32-Daten.

## Bestanden und noch nicht behauptet

Bestanden wurden:

- strikte DSP-Typprüfung und Donor/Carrier/UI-Micro-Typprüfung;
- neue F3-Prüfungen: nativer Signaltransport, Tonhöhenverhältnisse 1/2 und 1, +7 und Oktave, zwei gleichzeitige Stimmen, kontinuierliches Glissando, Carrier-Halten gegenüber Donor-Abklingen, gezeichnetes Ausfaden, exakte Nullpausen, deterministische Rückkehr, Abbruch und 44,1/48-kHz-Ausgang bei 48-kHz-Donor;
- dieselben aktiven Wege auf den vier aufgenommenen Körpern;
- vorhandene Donor-Resynthese-Fix­turen auf dem neuen Standardweg, Identity-Adaptervertrag und 25 bestehende Lifecycle-Szenarien;
- Cecilia-Regler-/DSP-Prüfung als Schutz der unveränderten anderen Hörpfade;
- Singlefile-Build und native Browserprüfung mit tatsächlicher aufgenommener Stimme: Import, Extraktion, gemalte Figur, Methoden-/Registerwahl, Rückkehr und echter WAV-Download;
- Patch-Apply und Vergleich der daraus erzeugten Dateien mit dem gelieferten Quellstand.

Die gesamte historische Runtime-Suite wurde nicht pauschal neu qualifiziert. Die genannten Prüfungen decken die geänderten kalten Forge-Wege und angrenzenden musikalischen Verträge ab.

Noch offen: große Registersprünge ohne hörbare Granularität; besonders geräuschreiche oder stark unregelmäßige Stimmen; zuverlässig phasenrichtige Körper aus polyphonen Donors; portables Speichern der Samplebank; ausgearbeitetes Gesten-/Zustandsmatching. Sehr kurze Ausschnitte können hörbare periodische Wiederkehr besitzen. Eine Phrase mit mehreren Vokalen kann auch als Timbre mehrere Vokalfarben behalten. Das sind konkrete Eigenschaften dieses Modells, keine zusätzliche generische Rauschquelle.

## Bezug zu den beiden Discovery-Dokumenten

Die F2-Discovery und das Schwarmdeuter-Brainstorming bleiben wichtige Grundlagen. Die unabhängigen spektralen Peaks aus F2 bleiben vorhanden. Der bisherige Engpass war jedoch nicht allein ein fehlendes relationales Graphfeld: Die aktive Ausgabe hatte charaktertragende Signalstruktur bereits durch ihre Repräsentation verworfen. F3 löst zunächst dieses Problem durch erhaltenes Klangmaterial und einen anderen Synthesevertrag.

Ein sinnvoller nächster Schwarm-/Zustands-Schritt würde mehrere beobachtete Körperregionen, Pulsstabilität, Resonanzverläufe und Gestenbezug kartieren und daraus einen kleinen spielbaren Instrumentenkörper kompilieren. Er darf nicht bloß vorhandene FFT-Felder umbenennen. Das nächste Hörurteil soll bestimmen, ob zuerst Pulsmarkierung/Grain-Qualität oder diese Zustandswahl verbessert werden muss.

## Primärquellen und methodische Einordnung

Geprüft am 5. Oktober 2026:

- [Röbel, DAFx 2010: A Shape-Invariant Phase Vocoder for Speech Transformation](https://www.dafx.de/paper-archive/2010/DAFx10/Roebel_DAFx10_P84.pdf): diskutiert PSOLA/SOLA, Phasenkohärenz und Qualitätsprobleme von Geräuschkomponenten bei Transformation. Das ist ein wichtiger Anschluss für komplexere Hybridvarianten; F3 implementiert diesen gesamten Phasenvocoder nicht.
- [Rubber Band, offizielle technische Notizen](https://breakfastquay.com/rubberband/technical.html): samplebasierte Zeit-/Pitch-Manipulation, Transienten und Phasenkohärenz; die Seite beschreibt ausdrücklich den R2-Stand. [Aktuelle Projektseite](https://breakfastquay.com/rubberband/) wurde ebenfalls geprüft. Rubber Band ist nicht in F3 eingebunden.
- [Seed-VC, Autorenrepository](https://github.com/Plachtaa/seed-vc): aktuelle verfügbare Referenz für lernbasierte Voice-/Singing-Voice-Conversion. Ein trainierter Content-/Timbre-Ansatz ist ein eigener möglicher kalter Backend-Zweig, kein kleiner zusätzlicher Regler des bisherigen Synthesizers. Hier ist kein neuronales Modell eingebaut; F3 erhebt keinen SOTA-Ranganspruch.
- [DDSP, Autorenrepository](https://github.com/magenta/ddsp): kombiniert gelernte Parameter mit expliziten DSP-Bausteinen; der harmonische Synthesizer nimmt unter anderem F0 und harmonische Verteilung getrennt entgegen. Das passt strukturell zum Carrier-/Donor-Vertrag. Meine Einschätzung: Ein bloßer Import solcher Bausteine würde die F2-Klangidentität noch nicht reparieren; ein tatsächlich trainiertes Timbre-/Decoder-Modell wäre ein eigener Backend-Schritt. F3 bindet DDSP nicht ein.
- [librosa-Beispielaufnahmen, offizielle Dokumentation](https://librosa.org/doc/main/recordings.html): Herkunft der realen Testkörper. Die vollständigen Metadaten-/Lizenztexte und Dateien liegen im Nachweispaket.

Die Implementierung wurde für diesen Arbeitsbereich geschrieben; es wurde kein fremder DSP-Quellcode aus diesen Projekten kopiert.

## Dateibereiche und Reproduktion

Neu: `donorHybrid/donorHybridModel.ts`, `donorHybrid/renderDonorHybrid.ts`, F3-DSP- und Browserprüfungen. Geändert: `donorProjectionTypes`, `donorMaterialAnalysis`, aktives `donorProjection`-Routing, Donor-Runtime, Workspace-Hook, Vergleichsstrip und dessen Props bis zur Room-Komponente. Der bestehende, bereits in F2.1 korrigierte AudioEngine-/Exportpfad reicht das gewählte Modell weiterhin durch. Kein neuer AudioNode-Baum und keine Arbeit pro Teilton im Live-Instrument wurden hinzugefügt.

Im Quellstand: `npm ci`, `npm run test:spectralforge-donor:f3`, `npm run test:spectralforge-donor:f1`, `npm run test:spectralforge-cecilia:c1`, `npm run typecheck:micro:l3lab-spectral-donor-carrier`, `npm run build:core-singlefile`.

Die vier Aufnahmen sind optionale reale Testdaten. `check-spectralforge-donor-hybrid-f3.mjs --fixtures <Ordner-mit-fixtures.json> --out <Ausgabe>` ergänzt sie. Die JSON-Auswahl sowie Original-OGGs/WAVs und Lizenzen sind im Nachweispaket. Der Browsercheck akzeptiert `--html`, `--fixture`, `--out`, `--playwright`, `--chromium`; ohne Optionen verwendet er die Pfade dieser Arbeitsumgebung.

Für den nächsten eigenen Test: neuen Stand öffnen, Audio laden, geeignete kurze Passage wählen und neu extrahieren. **Originalkörper · Hybrid** ist dann Standard. Original / Modell / +7 / Figur und die Registerwahl prüfen; **Spektral · F2** erlaubt einen unmittelbaren Gegenvergleich auf derselben Figur. Lange Linie, Ausfaden und kurze getrennte Töne unterscheiden den Timbre-Erhalt von der Artikulation.
