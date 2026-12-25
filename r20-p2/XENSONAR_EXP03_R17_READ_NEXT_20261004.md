# XenSonar EXP03 R17 – Arbeitsgrundlage und nächster Schritt

Stand: 2026-10-04. Branch: `exp03-r17-persistent-sample-pilot`.
Basis: R16, Commit `4e6fd42ab4bd583fe53ce816531bd4ecf8157bbb`.

## Ergebnis

Der persistente Sample-Pilot ist implementiert. Mehrere Sample-Noten teilen eine
vorbereitete PCM-Bank und einen AudioWorklet. Nach der Übernahme erzeugt der
Main-Thread keine BufferSource-/Gain-Paare pro Grain und keinen Panner pro Note.
Der DSP erzeugt die weiteren Grains anhand der Audio-Uhr selbständig. Ein Stall
des Main-Threads muss deshalb keine Lücke in einer bereits übernommenen Note
verursachen. Synth-/Aux-Wege sind dadurch noch nicht vollständig migriert.

Die Sample-Grain-Mathematik ist aus dem bisherigen Renderer extrahiert. Beide
Backends verwenden dieselben Startzeiten, Quellpositionen, Rates und 160-Punkte-
Gain-Kurven. Der Vergleich gegen eine eingefrorene, unabhängige R16-Referenz ist
exakt. Das bedeutet noch keine identische Browser-Ausgabe: der neue DSP nutzt
lineare Float32-PCM-Interpolation; der native BufferSource-Resampler ist davon
getrennt zu prüfen, insbesondere bei Pitch und unterschiedlichen Sampleraten.

## Welche Ausgabe verwenden?

| Datei | Verwendung |
| --- | --- |
| `XENSONAR_EXP03_R17_CORE.html` | Normaler Core. Raw Resident aktiviert; Sample-Backend bleibt beim bisherigen Renderer. |
| `XENSONAR_EXP03_R17_SAMPLE_PILOT_CORE.html` | Core mit aktiviertem persistentem Sample-Pilot. Unterstützte, vorbereitete Sample-Banken können übernehmen; andere Fälle bleiben im bisherigen Renderer. |
| `XENSONAR_R17_SAMPLE_NATIVE_COMPARISON.html` | Eigenständiger Browser-Klangvergleich. Ein Klick berechnet 60 native R16-Ausgaben und entsprechende R17-DSP-Ausgaben. Messwerte als JSON speicherbar; A/B-Anhören des Falls mit größter relativer Abweichung. |
| `XENSONAR_EXP03_R17_SOURCE.zip` | Vollständiger Quellstand einschließlich mitgeführter Abhängigkeiten. |
| `XENSONAR_EXP03_R17_CHECKPOINT.zip` | Fortsetzbarer Stand: Quell-ZIP, Git-Bundle mit Historie, beide Core-Ausgaben, Klangvergleich, Dokumentation, Patch und Prüfbelege. |
| `XENSONAR_EXP03_R16_TO_R17.patch` | Änderungen gegenüber R16. |

Die Pilotaktivierung ist absichtlich keine neue Default-Einstellung. Der
Browser-Klangvergleich wurde hier erstellt und auf Syntax geprüft, aber nicht
in einem nativen Browser ausgeführt. Er vergleicht OfflineAudioContext mit dem
produktiven DSP-Core; die tatsächliche Worklet-/Worker-Nachrichtenstrecke wird
separat in den Integrationstests geprüft. Er ist keine physische Live-Abnahme.

## Besitz, Übergabe und Ressourcen

- Eine Bank gehört zur stabilen Token-Ref, zum Tokenwert und zum AudioContext.
  Mehrere React-Ref-Hüllen erzeugen keine konkurrierenden Besitzer.
- Die PCM-Kopie entsteht nur kalt. Ein tatsächlicher Worker prüft die Daten und
  erstellt die bekannte Microcut-Map. Der Cache-Buffer wird niemals detacht.
- Main reserviert Noten- und Grain-Kredit vor Arm. Während der Übernahme läuft
  für diese Note kein Legacy-Grain weiter. Owned bestätigt dieselbe Grenze.
- Doppeltes Arm erzeugt keine zweite Stimme und keine falsche Ablehnung.
- Steueränderungen tragen einen Audio-Zeitstempel. Bereits erzeugte Grains
  behalten ihre Parameter. Unveränderte Steuereinstellungen erzeugen keinen
  kontinuierlichen Nachrichtenstrom.
- Drain bestätigt den ersten nicht erzeugten Grain-Index. Der bisherige Renderer
  darf erst ab diesem Index weiterarbeiten. Eigene DSP-Tails klingen aus und
  behalten ihre Kapazitätsreservierung bis zum Note-ended-Beleg.
- Im Fehlerfall wird die Bank zuerst hörbar getrennt. Erst dann darf Legacy
  zukünftige Rasterpositionen übernehmen. Unbestätigte DSP-Freigabe behält den
  Bank-Kredit; ein belegter Stop oder geschlossener Context gibt ihn zurück.
- Verspätete Ladeergebnisse dürfen weder eine neuere Szene ersetzen noch eine
  obsolete Bank unter einem neuen Playback-Token vorbereiten.

Grenzen: 32 DSP-Noten / 1.024 Grain-Slots pro Bank; 16 ausstehende Controls pro
Note; 128 Main-Claims / 16 Bankeinträge pro Besitzer; 1 kalte Sample-Vorbereitung
zur Zeit. PCM+Map und eine Pool-Pauschale von 1 MiB pro Sample-Bank teilen mit
Raw Resident ein globales 32-MiB-Konto. Dies ist ein Zulassungskonto, keine
Messung des gesamten Browser-Heaps oder des ursprünglichen AudioBuffer-Caches.

Unterstützt: 1–2 Kanäle, bis 1.048.576 Quellframes, Quellrate 8–192 kHz,
Ausgaberate 32–192 kHz, Render-Quantum bis 512 Frames, valide begrenzte
Notenprogramme. Größere/andere Banken, fehlende Worker-/Worklet-Unterstützung,
Kaltstart und Kapazitätsablehnungen nutzen den bisherigen Renderer. Banken
bleiben innerhalb einer Playback-Sitzung resident und werden an der bestehenden
Stop-/Token-Grenze freigegeben; automatisches Parken ist ein späterer Schritt.

## Prüfbelege

| Prüfung | Ergebnis |
| --- | --- |
| R17 DSP-Core | 55 Fälle PASS: 48 exakte Grain-/Gain-Vergleiche gegen vollständig eingefrorenes R16, außerdem Mehrstimmigkeit, Stall, Controls, Drain/Tails, Zeit-Sprung, Poolgrenzen, keine neuen Typed Arrays im Renderpfad sowie Tuning-Extreme bei langen Noten und 512-Frame-Quantum. |
| R17 Bridge + tatsächlicher Worker + tatsächlicher Processor | 18 Fälle PASS, einschließlich produktivem Sample-Renderer, Kalt→Warm-Übergabe, fehlenden/stalen Belegen, Doppel-Arm, Tokenwechsel in sechs Phasen, Fehlern, gemeinsamer Budgetgrenze und veralteten Scene-Loads. |
| R16 Sample-Ownership / R15 Gain-Scratch | 12 Fälle PASS / PASS. |
| Raw Resident Core / Bridge | 19 / 7 Fälle PASS. |
| Raw Fragment Core / Worker+Bridge | 6 / 14 Fälle PASS. |
| R12 aktive Pfade / R13 Material-Besitz / R14 Vorbereitung | PASS. |
| Local Field / Audio-Node-Registry / Infrastruktur | PASS. Field-Guard prüft nun die gemeinsame vorbereitete Repräsentation und deren Sampler. |
| TypeScript R16→R17, `tsconfig.json` | 451→451; dieselbe normalisierte Diagnose-Multimenge aus Datei, Code und Meldung. Geerbte Fehler bleiben bestehen. |
| Core-Build, HTML-Inspection und 3.800.000-Byte-Budget | PASS für normale und Pilot-Ausgabe. |
| `git diff --check` | PASS. |

CPU-Smoke-Test in Node: 500 Stereo-Quanten nach 50 Warmup-Quanten; bei 32 dichten
Noten Median ca. 0,88 ms für einen 2,67-ms-Block, mit und ohne Microcut. Keine
Poolfehler. Die vollständigen Verteilungen stehen im Checkpoint. Die Messung
ist weder ein Browser-Deadline-Beleg noch eine gerätebezogene Leistungszusage.

Der Buildumfang bleibt der Core. Die geerbte Xenpolar-Quelllücke ist in diesem
Schritt nicht behoben. Allgemeine Live-Bursts, physische Dropouts und die gesamte
Instrument-Latenz sind durch diese Tests nicht als erledigt nachgewiesen.

## Reproduktion

```bash
npm run test:sample-resident:exp03
npm run test:sample-voice-ownership:exp03
node tools/audio/test-sample-grain-envelope-scratch-r15.mjs
node tools/audio/test-raw-resident-exp03.mjs
node tools/audio/test-raw-resident-bridge-exp03.mjs
node tools/audio/test-raw-fragment-r5.mjs
node tools/audio/test-raw-fragment-bridge-r5.mjs
node tools/audio/check-sample-resident-type-parity-r17.mjs
npm run bench:sample-resident:exp03

VITE_XENSONAR_RAW_RESIDENT_DEFAULT=1 VITE_XENSONAR_SAMPLE_RESIDENT_PILOT=0 npm run build:core-singlefile
npm run inspect:html
npm run assert:html-budget

VITE_XENSONAR_RAW_RESIDENT_DEFAULT=1 VITE_XENSONAR_SAMPLE_RESIDENT_PILOT=1 npm run build:core-singlefile
npm run inspect:html
npm run assert:html-budget
node tools/audio/build-sample-resident-native-lab-r17.mjs
```

Der Type-Paritätscheck liest die R16-Dateien aus der enthaltenen Git-Historie;
für ihn das Git-Bundle klonen, statt nur das Quell-ZIP zu entpacken. Beim
ZIP-Entpacken können Paketmanager-Symlinks/Executable-Bits verloren gehen:
`git restore --worktree node_modules` im Bundle-Checkout stellt sie wieder her.

## Nächster konkreter Auftrag

1. Den nativen Klangvergleich im Zielbrowser ausführen und die 60 Messwerte
   einschließlich der Pitch-/Sampleraten-Fälle bewerten. Resampling- und
   Quellend-Abweichungen gezielt lösen, bevor der Sample-Pilot Default wird.
2. In der Pilot-Ausgabe reale Sample-Noten, Akkorde, Controls und Stop/Neustart
   spielen; im Zielgerät Hören und Main-Stall-Verhalten prüfen. Ein Offline-
   Vergleich ersetzt diese spielerische Abnahme nicht.
3. Danach Shared Aux als nächsten großen verbleibenden Node-/Timer-Erzeuger
   angehen und die frühe gemeinsame Zulassung nach bekannten Backend-Kosten
   anschließen. Parken ungenutzter Banken erst auf dieser stabilen Besitzbasis.

Keine neue breite Schatten-/Diagnose-Experimentreihe aufmachen. Die vorhandene
Diagnose-ZIP enthält den Sample-Bankstatus bereits; das nächste Ziel ist
qualifizierter Klang und weniger Arbeit im tatsächlichen Spielpfad.
