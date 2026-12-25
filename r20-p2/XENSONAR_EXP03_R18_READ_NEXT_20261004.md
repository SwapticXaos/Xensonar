# XenSonar EXP03 R18 – Partikel vorbereiten und persistent ausgeben

Stand: 2026-10-04. Branch: `exp03-r18-particle-resident`.
Basis: R17, Commit `158c2da57d1c1996dafcfab76e1624f1abe3b003`.
Der genaue R18-Head steht im Checkpoint in `WORKSPACE_STATE.json`.

## Ergebnis für das Instrument

Ein weiterer produktiver Spielpfad ist an einen persistenten AudioWorklet
angebunden: die synthetischen Partikeltöne und ausreichend früh geplante
Körperstimmen. Vorbereitete Stimmen erzeugen keine eigenen Oszillator-, Filter-
und Gain-Nodes mehr. Sie teilen einen festen Stimmenpool und Ausgänge zu den
bereits vorhandenen Effekten. Der musikalische Partikelplan bleibt erhalten.

Die Wellenformen entstehen einmalig in einem Worker. Filterkoeffizienten,
Hüllkurven-Zeitmarken und Abklingfaktoren werden vor der Übergabe an den
Audiothread berechnet. Im Renderblock verbleiben Tabellenlesen, Filterrechnung,
Hüllkurven-Fortschritt und Mischung. Ein Worklet ist weiterhin Teil von Web
Audio; die hörbare Signalberechnung kann deshalb nicht vollständig aus dem
Audiothread verschwinden. Die Entlastung betrifft insbesondere Graphaufbau,
Verkabelung, wiederholte Parameterberechnung und kurzlebige Audio-Nodes.

Die Attack-Zeitmarken und Pegel entsprechen in 296 geprüften Klangbestandteilen
dem eingefrorenen R17-Renderer. Es gibt keine zusätzliche Audiopufferstufe und
kein Warten auf kalte Vorbereitungen im Anschlagpfad. Der bestehende 5-ms-
Scheduling-Vorlauf für Partikeltöne bleibt erhalten. Verspätete DSP-Übergaben
werden als ganze Stimme verworfen; sie werden weder weich nachgeholt noch von
einem zweiten Renderer wiederholt.

## Welche Datei verwenden?

| Datei | Verwendung |
| --- | --- |
| `XENSONAR_EXP03_R18_PARTICLE_PILOT_CORE.html` | Für den neuen Partikel-Spielpfad. Raw Resident aktiv; Partikel-Pool aktiv; Samples weiterhin im bisherigen Renderer. Diese Variante isoliert die Änderung aus R18. |
| `XENSONAR_EXP03_R18_WORKLET_PILOT_CORE.html` | Kombinierter Entwicklungsstand mit Raw-, Sample- und Partikel-Worklet. Die Sample-Qualifikation aus R17 bleibt ebenfalls offen. |
| `XENSONAR_EXP03_R18_CORE.html` | Vergleichsausgabe mit Raw Resident; Sample- und Partikel-Pilot aus. Die gemeinsame vorbereitete Körperbeschreibung und frühe Eingabevalidierung gelten auch hier. |
| `XENSONAR_R18_PARTICLE_NATIVE_COMPARISON.html` | Eigenständiger Browser-Klangvergleich: 96 Fälle, native R17-Ausgabe gegen produktiven R18-DSP-Core, Attack- und Startabweichung separat. A/B-Anhören und JSON-Export möglich. |
| `XENSONAR_EXP03_R18_SOURCE.zip` | Vollständiger Quellstand mit den mitgeführten Abhängigkeiten. |
| `XENSONAR_EXP03_R17_TO_R18.patch` | Änderungen gegenüber R17. |
| `XENSONAR_EXP03_R18_CHECKPOINT.zip` | Fortsetzbarer Stand mit Quell-ZIP, vollständigem Git-Bundle, Ausgaben, Klangvergleich, Dokumentation und Prüfbelegen. |

Die beiden neuen Renderer bleiben bewusst Pilotvarianten. Die native Browser-
Ausgabe wurde hier nicht ausgeführt: Start-/Hüllkurvenverträge, DSP-Mathematik
und die tatsächliche Worker-/Processor-Nachrichtenstrecke sind geprüft;
hörbare Gleichwertigkeit und physische Live-Performance sind damit noch nicht
abgenommen. Die Worklet-Version ersetzt auch nicht automatisch den gesamten
Web-Audio-Effektgraphen.

## Was zuerst vorbereitet wird

1. Beim verfügbaren AudioContext lädt der Pilot das Modul und bereitet die
   Wellenformbank kalt in einem Worker vor. Ein Kaltstart spielt direkt weiter.
2. Ein Partikelereignis erhält seinen bisherigen musikalischen Tonplan.
   Die Körperbeschreibung wird einmal erzeugt und im Ereignis mitgeführt,
   statt sie bei der Ausgabe ein zweites Mal zu berechnen.
3. Ein warmer Backend-Pool reserviert Kapazität vor Stimmenzulassung,
   Filterkompilierung und Audio-Node-Arbeit. Volle Pools erzeugen keine weitere
   DSP-Stimme und keinen ersatzweisen nativen Graphen für diesen Versuch.
4. Die vorhandene musikalische Zulassung bestimmt weiterhin Pegel,
   Hüllkurvenskalierung und erlaubte Effektziele. Anschließend werden nur
   feste Datenrecords mit Audio-Zeitmarken übergeben.
5. Der DSP rendert bis zum bisherigen Stop-Zeitpunkt selbständig. Die
   Audio-Uhr bestimmt das Ende; ein stillstehender Main-Thread muss die bereits
   übernommene Hüllkurve nicht laufend nachliefern.

Sofort beginnende Körperstimmen bleiben beim direkten Renderer. Nur bereits
verzögerte, partikeleigene Oszillatorstimmen mit mindestens 5 ms verbleibendem
Vorlauf können übernehmen. Das verhindert eine künstliche Verzögerung ihres
kurzen Körperattacks. Körperrauschen, Partikel-Rauschakzente und Sample-Presets
behalten ihre bisherigen Wege. WaveStarter-, Keyboard- und Entrophon-
Körperstimmen werden durch diese Klassifikation nicht migriert.

## Grenzen und Besitz

- Ein persistenter Partikel-Pool pro AudioContext; 64 Stimmen und maximal
  96 Filterstufen. Ein normaler Ton kostet eine Stufe, ein Körperton drei.
- 16 feste Mono-Ausgänge; dieselbe Zielverbindung wird wiederverwendet.
  Ein noch belegter Ausgang wird niemals für ein anderes Ziel umverkabelt.
- 32 übertragbare 320-Byte-Records; zurückgesendete Buffer werden wiederverwendet.
  Kein unbegrenzter Nachrichten-/Objektvorrat bei einem Eingabesturm.
- 2.048 Phasenpunkte, exakt nach Harmonischenzahl adressierte Tabellen bis
  127 Harmonische, vier Wellenformen. Bank: 3.130.872 Bytes.
- Bank plus 64-KiB-Poolpauschale teilen das vorhandene globale 32-MiB-
  Resident-Konto mit Raw und Sample. Das Konto misst nicht den gesamten Heap
  oder native AudioBuffer-/WASM-/Effektbestände.
- 32–192 kHz Ausgaberate, bis 512 Frames pro Renderblock, bis 5 s pro Stimme;
  positive Frequenzen unter Nyquist. Nicht unterstützte/kalt vorbereitete
  Fälle nutzen den direkten Renderer, bevor eine DSP-Stimme beansprucht wird.
- Session und monotone Command-ID verhindern veraltete oder doppelte Angriffe.
  Sobald übergeben wurde, gibt es für dieselbe Stimme kein Legacy-Replay.
- Tickets und aktive Tonregistrierung bleiben bis zum belegten DSP-Ende
  erhalten. Nur Wave-Sustain-Handles reagieren auf dessen Release-Geste.
- Bei Fehlern wird zuerst der Worklet-Ausgang getrennt und dann die
  Stimmenzulassung freigegeben. Erst neue Anschläge dürfen direkt weiterlaufen.
- Unbestätigte Bankfreigabe behält den Speicherkredit; `Released` oder ein
  geschlossener Context gibt ihn zurück. Cleanup/React-Remount ist eingefasst.
- Ein Audio-Uhr-Sprung beendet diesen sekundären DSP-Pool ohne Catch-up.
  Dieser Failover muss im Live-Browser noch auf tatsächliches Auftreten geprüft
  werden. Es ist keine Übernahme der engeren Keyboard-C11-Ausnahmeregeln.

## Prüfbelege

| Prüfung | Ergebnis |
| --- | --- |
| R18 Core / eingefrorener R17-Graph | 162 Fälle PASS: Ton- und Körpergraph unverändert bei deaktiviertem Pilot, vier Sampleraten, variable Blockgrößen, unabhängige Sinus-/Filter-/Gain-Rechnung, Zeit-Sprung, volle Pools und keine neuen Typed Arrays oder trigonometrischen/exponentiellen Funktionen im Renderpfad. |
| R18 produktiver Spielpfad + tatsächlicher Worker/Processor/Transfers | 19 Fälle PASS, einschließlich Kalt/Warm, exklusivem Besitzer, verspätetem Arm, Duplicate, Buffer-/Stimmen-/Filterbudget, Körper-Hybrid, fehlenden Belegen, Pause, Stop, Remount, Callback-Fehlern und gemeinsamem Bankkonto. |
| Preset-/Achsen-Vertrag | 296 Klangbestandteile über alle 22 Synth-Presets und vier Achsenecken: Start, Peak, Release, Stop, Pegel, Filterkoeffizienten und Rate gegen eingefrorenes R17 geprüft. |
| R17 Sample Core / Bridge, R16 Ownership | 55 / 18 / 12 Fälle PASS. |
| Raw Resident Core / Bridge, Fragment Core / Bridge | 19 / 7 / 6 / 14 Fälle PASS. |
| R12/R13/R14, Field, Node Registry, Infrastruktur | PASS. |
| Wave-Auswahl, einzelner Executor und Admission | PASS. |
| Live-Instrument-Suite; separate DSP-/Produkt-Responsiveness | PASS. Kontrollierte Audio-/React-Shells, keine physische Audio-Abnahme. |
| Vollständige `test:live-responsiveness`-Kette | Stoppt an einem geerbten Text-Guard in `test-protected-keyboard-routing-400-3.mjs:42`. Das gelesene `src/App.tsx` ist bytegleich zu R17; der behauptete Text fehlt bereits dort. Die beiden übrigen tatsächlichen Responsiveness-Prüfungen bestehen separat. Kein neuer R18-Fehler als PASS umetikettiert. |
| TypeScript `tsconfig.json` R17→R18 | 451→451, dieselbe normalisierte Datei/Code/Meldungs-Multimenge. Geerbte Fehler bestehen weiter. App-Konfiguration ebenfalls 19→19. |
| Drei Core-Builds / HTML-Inspection / Budget | PASS. 3.611.749 / 3.628.009 / 3.676.572 Bytes; jeweils unter 3.800.000 Bytes, keine externen Script-Tags. |
| Native Klangvergleich | 96 Fälle erzeugt und Script-Syntax geprüft; nicht im nativen Browser ausgeführt. |
| `git diff --check` | PASS. |

CPU-Smoke-Test in Node: bei 64 Tönen / sieben Bussen Median etwa 0,159 ms,
P99 etwa 0,234 ms für einen 2,667-ms-Block. Bei 32 dreistufigen Körperstimmen
Median etwa 0,080 ms. Keine Poolfehler oder nicht endlichen Samples. Die kalte
Bankvorbereitung lag hier bei etwa 15 ms im Node-Probeprozess und liegt in der
Anwendung im Worker. Dies ist kein Vergleich mit dem nativen Browser-CPU-
Aufwand und keine gerätebezogene Deadline-Zusage. Verteilungen liegen im
Checkpoint in `verification/r18-bench.json`.

## Noch offen und nächster Schritt

Die native Oszillator-Ausgabe besitzt browserspezifische Bandbegrenzung und
Tabellenwahl. R18 begrenzt auf 127 Harmonische und interpoliert linear. Die
richtigen Waveform-Koeffizienten und Q-Einheiten ersetzen deshalb keinen
hörbaren Browservergleich. Zuerst die bereitgestellten 96 Fälle auf dem
Zielbrowser ausführen und Attack/Onset/RMS sowie A/B prüfen; dazu den R17-
Sample-Vergleich beibehalten. Danach reale dichte Partikelgesten gegen dieselbe
direkte Ausgabe vergleichen: Anschlag, Pausen/Resume, schnelle Presetwechsel,
Pool-Rejections, Main-Thread-Stalls und Effekt-Routing.

Erst nach dieser Qualifikation die passende Variante zum Standard machen.
Weitere große Hebel sind die verbleibenden nativen Rausch-/Oversamplingketten
und mehrfach vorhandene Effektgeräte. Ihre Migration muss den kurzen Attack
und die bestehende Übersteuerung erhalten. Der nächste Schritt soll am
tatsächlich hörbaren und gemessenen Engpass ansetzen, statt weitere parallele
Schattenrenderer oder fortlaufende Diagnose-Polls hinzuzufügen.

## Reproduktion und Fortsetzung

```bash
npm run test:particle-resident:exp03
npm run bench:particle-resident:exp03
node tools/audio/check-particle-resident-type-parity-r18.mjs
node tools/audio/build-particle-resident-native-lab-r18.mjs

# Isolierter Partikel-Pilot
VITE_XENSONAR_RAW_RESIDENT_DEFAULT=1 \
VITE_XENSONAR_PARTICLE_RESIDENT_PILOT=1 \
VITE_XENSONAR_SAMPLE_RESIDENT_PILOT=0 npm run build:core-singlefile
```

Im kombinierten Pilot auch `VITE_XENSONAR_SAMPLE_RESIDENT_PILOT=1` setzen.
Zum direkten Vergleich beide Pilotflags auf `0` setzen. Core bleibt der
Buildumfang; die geerbte Xenpolar-Quelllücke ist nicht Teil dieser Änderung.

Für einen neuen Workspace zuerst `CHECKPOINT_START.md` aus dem Checkpoint
lesen. Das Git-Bundle enthält die vollständige lokale Historie. Bei einem
ZIP-Checkout mit verlorenen Node-Symlinks/Dateimodi stellt
`git restore --worktree node_modules` diese aus dem Bundle wieder her.
Im bestehenden Workspace auf diesem R18-Branch fortsetzen; keine alte R17-
Datei über den neuen Stand legen.
