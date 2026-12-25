# Read Next · Spectral Forge Cecilia C1

Stand: 2026-10-05. Eigenständiger Arbeitszweig auf **R20 P1.2 + Forge Donor F1**. Die P2-/Entrophon-Arbeiten anderer Chats sind hier nicht enthalten.

## Direkt testen

1. `Xensonar_R20_P1_2_FORGE_CECILIA_C1_CORE.html` im Browser öffnen.
2. II. Materialschmiede → SpectralForge → eine Figur malen.
3. Gestalt-Projekte öffnen → **Neu sichern** → **Cecilia** wählen.
4. Im **Zündlabor · Cecilia** zunächst „Vokal · P1.2“ hören. Dann Vokal, Mundraum, Atem, Präsenz und Vibrato bewegen.
5. Zu Antonia/Bert wechseln und zu Cecilia zurückkehren. Die Klangwerte bleiben pro Hörpfad erhalten.
6. Nach Klangänderungen **Neu sichern**, um die Werte im Projekt abzulegen. Anklicken dieses gespeicherten Projekts stellt die Werte wieder her.
7. „An Materialspur senden“ verwendet denselben Klangrenderer und dieselben Klangwerte. Der Export umfasst die ganze Figur; die kurze Bibliotheksvorschau ist auf sechs Sekunden begrenzt.

`Spectral_Forge_Cecilia_C1_Hoervergleich.html` enthält die P1.2-Vibrato-Referenz, Cecilia vorher/nachher auf derselben Figur und Beispiele für Vokalform/Atem/Vibrato. Die Vergleichspegel sind angeglichen. Keine Plugins, kein Server und keine Anmeldung nötig.

## Was geändert wurde

Der aktive Cecilia-Hörpfad erhielt bisher feste Parameter. Die sichtbaren generischen Synth-Labor-Regler wurden nicht an seinen tatsächlichen Renderer weitergegeben. Der alte Vokalkörper arbeitete mit nur vier Oszillatorlagen und einer sehr groben Vokalgewichtung.

C1 verwendet einen festen spektralen Vokalkörper aus der vom Nutzer bevorzugten **P1.2-Rekonstruktion „Vokal mit Vibrato“**. Aus dem stabilen Teil wurden 40 harmonische Amplituden gemittelt; die Stimme wird synthetisch neu aufgebaut. Es wird kein PCM-Sample in die Figur hineingespielt. Das Modell erhält eine kohärente Periodenphase und interpolierte, bandbegrenzte Wavetables mit bis zu 128 harmonischen Komponenten. Die Resonanzstruktur liegt in absoluten Hz; die Figur steuert die Grundtonbewegung. Vokalform und Mundraum können die Resonanzen separat verschieben.

Atem wird frequenzbegrenzt, an die Öffnungsphase der Stimme gekoppelt und mit der gezeichneten Note ein-/ausgeblendet. Vibrato, langsame Tonhöhenschwankungen und kleine Pegelbewegungen lassen sich unabhängig dosieren. Leere Stellen der Figur bleiben nach einer maximal vier Millisekunden langen Ausblendung stumm.

Die musikalische, Root-Follow-bezogene Höhenlesart von Antonia/Bert/Cecilia bleibt erhalten. C1 stellt diese Pfade nicht auf eine direkte Kopie der sichtbaren Bild-Hz-Achse um.

## Regler und Hörpfade

| Bereich | Cecilia | Antonia | Bert |
|---|---|---|---|
| Gemeinsame Spielweise | Stimmen, Tonübergang, Ansprache, Ausklang, Körperpegel | dieselben Begriffe | dieselben Begriffe |
| Klangkörper | Vokal A–E–I–O–U, Mundraum, Atem, Präsenz | FM-Tiefe | Faltfarbe |
| Stimmbewegung | Vibrato-Tiefe, Vibrato-Tempo, Lebendigkeit | eigene FM-Logik | eigene Falt-Logik |

Antonia/Bert behalten ohne manuelle Eingriffe ihre bisherige, aus der Figur abgeleitete Ansprache/Ausklang/Tonübergänge. Diese drei Regler zeigen deshalb zunächst **„Figur · auto“**. Bewegen des Reglers setzt einen expliziten Wert; Zurücksetzen stellt den automatischen Zustand wieder her. Die unveränderten Grundstellungen wurden gegen F1 auf Sample-Gleichheit geprüft.

Cecilia bietet vier Ausgangspunkte: **Vokal · P1.2**, **Sanftes U**, **Helles E**, **Hauchstimme**. Das Zündlabor öffnet den passenden Reglerbestand für den gewählten Hörpfad. Die kompakte Ansicht ist einklappbar.

Für Pure Dieter werden die wirkungslosen generischen Regler ausgeblendet. Sein Bereich erläutert die tatsächlich verwendeten, gespeicherten Raw-Synthesewerte. HarmonicXplorE/SpektralSynthese behalten ihre bisherigen eigenen Laborbereiche. Diese beiden Engines wurden hier nicht umfassend neu entwickelt.

## Verdrahtung und Speicherung

Neue optionale `readerSettings`-Bänke für `fm`, `acid`, `vocal` innerhalb des vorhandenen Synth-Lab-v1-Snapshots. Alte Projekte bleiben lesbar. Beim Auswählen eines alten Projekts werden die neuen Bänke geleert, sodass keine fremden Klangwerte hineingeraten.

Audition und Prewarm geben die ausgewählten Werte an den tatsächlichen Polytrace-Renderer weiter. Die Werte gehen in seine Cache-Identität ein. Der Exportweg benutzt für A/B/C nun ebenfalls diesen Renderer, statt einen anderen Root-Follow-Config-Körper zu erzeugen. Die Lautstärke der Vorschau wird beim Export in den WAV-Pegel eingerechnet. Der bisherige Material-Cache wird für diese Pfade umgangen, um keinen anders gerenderten Körper wiederzuverwenden.

Regleränderungen aktualisieren die aktive Bibliotheksvorschau nach 180 ms Ruhe. Änderungen während einer laufenden Vorbereitung werden nachgeholt; Schließen des Fensters räumt vorgemerkte Aktualisierungen auf.

## Validierung

- Cecilia-DSP: alle zwölf sichtbaren Regler ändern reale Samples; Körperpegel null ergibt Stille.
- Deterministische Berechnung, begrenzte/finite Samples, Pausen, Dauer und unabhängige Bänke geprüft.
- Antonia/Bert-Grundstellungen **Sample für Sample und mit identischer Identität** gleich F1. FM-Tiefe und Faltfarbe greifen hörwirksam in ihre Engines ein.
- Native WebAudio im gebauten HTML: Malen → Sichern → Cecilia hören → Regler → Pfadwechsel → Sichern/Wiederladen → Materialexport. Keine ungefangenen Browser-Ausnahmen.
- Der tatsächlich über die Oberfläche registrierte WAV-Export wurde unabhängig mit dem Reader-DSP rekonstruiert: **0 PCM-Einheiten Abweichung** nach identischer Lautstärkeanpassung und PCM16-Kodierung.
- Strenge Cecilia-DSP-Typprüfung und Spectral-Komponenten-Typprüfung bestanden.
- Donor-F1-Resynthese, Identitätsvertrag und 25 Carrier/Donor-Lifecycle-Szenarien bestanden.
- Core-Singlefile-Build unter dem bestehenden 3,8-MB-Budget.

Die harmonische Spektralähnlichkeit zur P1.2-Referenz bei 200 Hz steigt im kontrollierten Vergleich von **0,2825 auf 0,9987**. Das ist ein Spektralvergleich, keine Klangqualitäts- oder Sprecheridentitätsbewertung. Die fünf Vokalpositionen behalten dabei 200 Hz Grundton. Bei eingestellten 45 Cent / 5 Hz wurden etwa 41 Cent periodische Bewegung gemessen; die Einschwingphase schwächt die Bewegung anfangs ab.

## Reproduzieren

```sh
npm run test:spectralforge-cecilia:c1
npm run typecheck:micro:l3lab-spectral-components
npm run test:spectralforge-donor:f1
npm run build:core-singlefile
```

Erweiterter A/B- und Exportvergleich:

```sh
node tools/check-spectralforge-cecilia-c1.mjs --baseline /pfad/zur/Donor-F1-Quelle --native-evidence /pfad/zur/entpackten/Evidenz --out reports/cecilia-c1
```

Browserprüfung mit eigenen Runtime-Pfaden:

```sh
node tools/check-spectralforge-cecilia-browser-c1.mjs --html dist/index.html --playwright /pfad/zu/playwright/index.mjs --chromium /pfad/zu/chromium --out reports/cecilia-browser
```

Das Evidenzpaket enthält die echten Testberichte, WAVs, den nativen Export und dessen synthetische Testfigur. `verify-spectrum.py` benötigt NumPy/SciPy; im Quell-Arbeitsverzeichnis mit der zugehörigen `../reference`- und `../evidence`-Anordnung ausgeführt.

## Merge und Grenzen

Der Patch **FROM_DONOR_F1** wird relativ zum F1-Quellstand angewandt, nicht direkt auf P2. Der vollständige Quell-ZIP enthält den gesamten P1.2+F1+C1-Stand ohne Abhängigkeiten/Build-/Test-Caches. Vor dem späteren P2-Merge vor allem die beiden Synth-Lab-Verträge, den Renderer, die Audition-/Transfer-Wege und den Labor-Editor prüfen. Die anderen Sensorna-/Live-Instrument-Pfade wurden nicht gepatcht.

C1 ist eine gestaltbare synthetische Vokalstimme mit einer festen Referenz. Persönliche Sprecheridentität, Sprache/Text und allgemeiner Sample-zu-Instrument-Transfer sind weiterhin eigene Entwicklungsaufgaben. Der rudimentäre Donor-Hinweis bleibt daher bestehen. Am nächsten sinnvollsten ist der Nutzer-Hörtest: P1.2-Referenznähe, Vokaldifferenzierung, Atemintegration, dichte Figuren, hohe/tiefe Register und Reglergefühl.

Referenz-WAV SHA-256: `6ac230ee96bb9552534c3941e058c661e4c41a484760ed73cc7e5437ef3129c7`.
