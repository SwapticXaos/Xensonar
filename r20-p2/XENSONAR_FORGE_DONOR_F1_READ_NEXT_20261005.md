# Xensonar R20 P1.2 · Spectral Forge Donor F1

Stand: 2026-10-05. Eigenständiger Patch auf **R20 P1.2 PARAM_GATE**. P2/P2.1 wurde hier nicht eingebaut; der spätere Merge erfolgt anhand der separaten Patchdatei.

## Was jetzt anders ist

Der Donorpfad analysiert bewegte, periodische Klangkörper mit kurzen Fenstern von etwa fünf lokalen Perioden statt mit starren langen Fenstern. Das verhindert in den Prüfklängen, dass Vibrato-Obertöne als Geräusch oder inharmonische Resonanzen verschwinden. Eine Prüfung der tatsächlich gemessenen Gipfel auf das Obertonraster verhindert zugleich, dass ein Glockenklang durch zufällige Autokorrelation als Stimme behandelt wird. Die Grundtonsuche bevorzugt bei fast gleich guten Perioden den kürzeren glaubwürdigen Zeitraum; das verringert Oktavsprünge bei geräuschhaltigen Stimmen.

Die Resonanzhülle wird auf einer festen Hz-Achse mit 96 Bändern aus den aufgelösten Obertonamplituden interpoliert. Die bisherige breite Glättung füllte die Täler zwischen Formanten auf: Ihre Korrektur konnte die alte Klangfarbe bei Transposition nicht ausreichend herausrechnen. Der Renderer verwendet die Hülle am neuen Ton und korrigiert die alte Hülle. Im kontrollierten +7-Vokaltest liegt die stärkste Resonanz dadurch bei ungefähr 600 Hz statt bei ungefähr 900 Hz.

Die Geräuschsynthese verwendet dieselbe logarithmische Frequenzachse wie die Analyse. Die tatsächliche Filterenergie inklusive überlappender Bänder wird kalibriert. Die zusätzliche Quadratwurzel der bereits als Amplituden aggregierten Residualbänder wurde entfernt. Saubere Donoren erhalten keinen künstlichen Geräuschsockel. Es handelt sich weiterhin um neu erzeugtes, spektral gefärbtes Geräusch, nicht um die genaue Mikrostruktur des Originals.

Der V3-Renderer blendet zwischen benachbarten Klangzuständen und Tonlagen kontinuierlich. Nutzbare Obertöne werden bis zur Nyquist-Grenze einzeln ausgeblendet statt durch eine grobe 64/32/16/8-Stufung abgeschnitten. Sustain-Zustände laufen reflektiert weiter; die Carrier-Tonhöhe läuft in Log-Hz. Gemalte Pausen bleiben exakt still und werden auf der aktiven Seite kurz ausgeblendet.

„Original“, „Modell“, „+7“ und „Figur“ verwenden nun denselben ausgewählten Klangkörper und dieselbe Rendererentscheidung. Auch modales und unvoiced Material erhält eine Vergleichsstrecke. Ein Stop-Fehler wurde behoben: Gemeinsames Vorschau-Cancel beendete zuvor den Donor vor dem Toggle, wodurch Stop erneut rendern konnte. Ein Wechsel von einem laufenden Vergleichston direkt zur Figur startet jetzt die Figur. Die Kennzeichnung **rudimentär** steht ausdrücklich an Extraktion und Donor-Bereitschaft. Der Prozentwert ist als **Spektral** benannt, nicht als Wiedererkennbarkeit.

## Vermittelnde Schicht

Die vorhandene Trennung bleibt die Grundlage: Carrier-Linien liefern Zeit, Tonhöhe, Pegel und Mehrstimmigkeit; das Donormodell liefert relative Obertöne, Phasen, die Resonanzhülle in absoluten Hz und die Geräuschverteilung. Der gemessene Donor-F0 dient als Analysekoordinate. Er wird beim Spielen der Figur ersetzt. In den Diagnose-JSONs gehören `referenceHz/noise/modal` zum älteren Projektionsmodell; bei Route `body-v3` sind die lokalen Body-Werte maßgeblich.

Diese Aufteilung ist mit der F0/Spektralhülle/Aperiodizität-Trennung etablierter Vocoder verwandt, etwa [WORLD](https://github.com/mmorise/World). F1 ist eine eigene vereinfachte Analyse/Synthese und enthält keine WORLD-Implementierung und kein trainiertes Voice-Cloning-Modell.

## Nachweise und Grenzen

Alle Zahlen betreffen deterministische **synthetische** Klänge, keine Identifikation realer Instrumente oder Personen. Spektrale Kosinusähnlichkeit ist kein Wahrnehmungs- oder Erkennungsurteil.

| Prüfung | P1.2 | F1 |
|---|---:|---:|
| Vibrato-Vokal, Original → Modell | 0.720 | 0.999 |
| Dunkler geräuschhaltiger Vokal, Original → Modell | 0.818 | 0.920 |
| Dunkler geräuschhaltiger Vokal, feste Carrier-Linie | 0.266 | 0.927 |
| Inharmonischer Anschlag, Original → Modell | 0.438 | 0.998 |
| Inharmonischer Anschlag, feste Carrier-Linie | 0.942 | 0.999 |

Beim Anschlag enthielt der alte Modell-Vergleich einen anderen Syntheseweg als die Figur; dieser Fehler ist Teil des gemessenen Unterschieds. Der Einzel-FFT-Vergleich einer konstanten Carrier-Linie mit dem bewegten Vibrato-Original verbessert sich nicht (0.812 → 0.801), weil die Figur eine andere Tonhöhenbewegung vorgibt. Die Rekonstruktion mit Originaltonhöhen und die unabhängige Log-Hz-Glissandoprüfung kontrollieren diese beiden Aufgaben getrennt.

Die +7-Prüfung des Resonanzmodells erreicht 0.984 Ähnlichkeit zur kontrollierten festen Resonanzvorlage und 0.680 zur mitverschobenen Vorlage. Zwei gleichzeitig klingende Carrier-Stimmen, exakte Pausen, Abbruch, stille Auswahl, Mehrereignis-Auswahl und gegenphasiges Stereo bestehen. Die geräuschhaltige Grundtonprobe bei 44.1/48 kHz rekonstruiert mit 0.985/0.987. Dunkle und helle Geräuschmodelle unterscheiden sich im gemessenen Hoch-/Tieffrequenzverhältnis um Faktor 24.

Bestanden: strikter DSP-Typecheck; Donor/Carrier- und Komponenten-Micro-Typechecks; 25 echte Lifecycle-Szenarien; Identity-Contract 133; Embodiment-Workflow-Boundary; R20-Parameter-Write-Gate; Core-Singlefile-Build und 3.8-MB-Budget. Native Chromium/WebAudio-Integration: Upload, Malen, Extraktion, sofortiger Wechsel aller vier Vergleiche, 8.89-s-Figur mit Loop und Stop, sowie Modell-Vergleich von Anschlag und Geräusch. Keine ungefangenen Seitenfehler. Dies bestätigt die Audiopuffer und Bedienung, nicht den Klang über echte Lautsprecher.

Zwei alte Guard-Skripte scheitern unverändert auch im Original-ZIP: `check-carrier-donor-lab-quarantine.mjs` erwartet eine nicht mitgelieferte Archivdatei; `check-spectralforge-basis-hearing-mode-ui.mjs` erwartet inzwischen andere Hörweisen-IDs und UI-Verdrahtung. Diese Prüfungen wurden nicht abgeschwächt oder als bestanden ausgegeben. Details in `reports/spectralforge-donor-f1/validation.json`.

## Weiterarbeiten / Merge

Die Quell-ZIP enthält den vollständigen Anwendungsquellstand ohne `node_modules` und Build-Caches. Abhängigkeiten aus der bestehenden `package-lock.json` installieren. Für den Browser-Build kann der optionale Electron-Binärdownload übersprungen werden:

```sh
ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci
npm run test:spectralforge-donor:f1
npm run build:core-singlefile
node tools/check-spectralforge-donor-resynthesis.mjs --out /tmp/donor-f1-audio
```

Der optionale native Browser-Test steht in `tools/check-spectralforge-donor-browser-f1.mjs`; er nimmt `--fixtures`, `--chromium`, `--playwright`, `--html` und `--report` entgegen. Die Daten stehen in `reports/spectralforge-donor-f1/`.

Zum Merge im Zielquellstand zuerst `git apply --check Xensonar_FORGE_DONOR_F1_FROM_P1_2.patch`, dann anwenden bzw. bei inzwischen veränderten UI-Dateien die kleinen Hunks manuell übertragen. Die Patchdatei verwendet relative Projektpfade. Inhaltliche Änderungen liegen in Donor-Analyse/Renderer, dem Proof-Facade, Donor-Workspace und wenigen Forge-UI-Komponenten; P1.2s Hauptinstrument und Worklets wurden nicht geändert.

Der nächste Qualitätsentscheid sollte mit echten Samples fallen: ein stabiler gesungener Vokal, ein einzelner Bläserton und eine Klaviernote. Zuerst Original/Modell, dann +7, anschließend dieselbe kurze Figur vergleichen. Wenn das Modell schon am Originalton unkenntlich ist, liegt der nächste Schritt in Analyse/Resynthese. Wenn erst +7 scheitert, liegt er in der Resonanz-/Anregungstrennung. Bei Klavier und Percussion bleibt eine detailliertere zeitliche Entwicklung einzelner Resonanzen/Anschläge ein sinnvoller nächster Ausbau. Erkennbarkeit einer individuellen Stimme über viele Register hinweg ist mit dieser Probe noch nicht belegt.
