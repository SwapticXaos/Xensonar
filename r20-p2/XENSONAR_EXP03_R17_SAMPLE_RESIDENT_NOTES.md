# R17 – Implementierungsnotizen

Die Benutzer- und Fortsetzungsübersicht steht in
`XENSONAR_EXP03_R17_READ_NEXT_20261004.md`.

## Module

| Modul | Zuständigkeit |
| --- | --- |
| `rootFollowSampleGrainMath.ts` | Gemeinsame exakte Grain-Geometrie und Gain-Kurve; schreibt vorbereitete Objekte/Arrays. |
| `rootFollowLocalFieldAutomation.ts` | Verfügbare Field-Grenze; serialisierbare Gain-Felder und gemeinsamer Sampler. Der Legacy-Compiler delegiert darauf. |
| `sampleResidentCore.ts` | Ein PCM-Paar pro Bank, 32 Noten, feste 1.024 Grain-Slots und 160-Punkt-Curves, vorab angelegte Noten-Ausgabepuffer, Audio-clock scheduling. |
| `sampleResidentProcessor.ts` | Identitätsbelegte Nachrichten, validierte Übernahme, Steuerwerte, Drain, Note-ended, Stop und Fehlerbericht. |
| `sampleResidentBridge.ts` | Bankvorbereitung, tatsächlicher PCM-Worker, Zuständigkeitsreservierungen, Handshake, Token-Fences, Watchdogs, Disconnect und quittierte Freigabe. |
| `residentPcmBankBudget.ts` | Gemeinsames 32-MiB-Konto für Raw und Sample; idempotenter Credit-Release. |
| `rootFollowSampleVoiceRuntime.ts` | Bestehender Sample-Einstieg. Metadata zuerst, Pilotroute vor Node-Erzeugung, Lazy-Panner nur für Legacy. |
| `rootFollowSamplePreparation.ts` | Atomare Scene-Vorbereitung, stabile Owner-Key, Warm-Kandidat erst nach gültigem Scene-Commit und Tokenprüfung. |

Die vorbereitete Raw-Microcut-Map ist wiederverwendet; der Raw-Loop-DSP selbst
ist nicht als Sample-DSP zweckentfremdet. Grains lesen Float32-PCM linear,
respektieren die native Duration-Argument-Grenze und nutzen getrennte Noten-
Summen vor dem Stereo-Panner-Modell. Diesen PCM-/Pan-Pfad qualifiziert die
Browser-Vergleichsdatei gegen echte R16-BufferSource-/Gain-/StereoPanner-Nodes.

## Zeit- und Kapazitätsmodell

Die Note hat ein fixes Raster aus R16. Neue Note-Controls ändern Base-Rate,
Peak und Fades für erst danach erzeugte Grains. Raster, Pitch-/Gain-Felder,
Tuning und Pan bleiben noteneigen. Controls werden nach Audio-Zeitstempel
angewendet, nicht nach Empfangswallzeit. Stationäre Werte werden nicht gesendet.

Ein DSP-Quantum erzeugt nur innerhalb seines Horizonts Grains. Ein Audio-Zeit-
Sprung berechnet den nächsten Index direkt und spielt vergangene Indizes nicht
nach. Die Überlappungsreservierung lautet:

`ceil((grainDurOut + 512 / outputSampleRate) / scheduleSpacing) + 2`.

Main und DSP reservieren denselben Umfang vor der Aufnahme. Dies berücksichtigt
auch bereits für das aktuelle Quantum erzeugte zukünftige Starts. Ein Drain
behält erzeugte Slots, beendet weitere Erzeugung und meldet `nextIndex`. Die
Note gibt ihre Reservierung erst nach dem Ablauf dieser Slots zurück.

Bei fehlender/ungültiger Rückmeldung darf Main nicht einfach parallel Legacy
spielen. Die gesamte Bank wird dann getrennt, Stop wird angefordert und der
Audio-clock-Gate erlaubt nur noch zukünftige ursprüngliche Rasterpositionen.
DSP-Release bleibt eigenständig: Disconnect ist der hörbare Beleg, Released ist
der PCM-Referenzbeleg. Ein unbelegter Stop verbraucht weiterhin Bank-Kredit.

Die Pools erzeugen während Render keine neuen Typed Arrays. Arm/Controls und
Receipt-Objekte sind begrenzte Nachrichtenarbeit; diese Implementierung erhebt
keinen Anspruch auf einen vollständig allokationsfreien gesamten JS-Thread.

## Prüf-Orakel

`tools/audio/fixtures/r16-sample/` friert R16-Runtime, -Planner und -Field-Sampler
unabhängig ein. Der neue DSP-Test vergleicht sämtliche Grain-Daten und jede
Gain-Kurve exakt mit dieser unabhängigen Referenz, statt nur zwei Aufrufer der
neuen gemeinsamen Mathematik zu vergleichen. Die Bridge-Tests laden die wirklich
generierten Worker- und Processor-Bundles in getrennte VM-Kontexte und nutzen
tatsächliche Structured-Clone-/Transfer-Operationen im Node-Shell.

Das Browser-Labor bündelt eine vollständig eingefrorene R16-Referenz separat vom
aktuellen DSP-Core. 48 Fälle variieren Quellrate, Kanäle, Granular-Modus und
Base-Rate; zwölf weitere prüfen die Pan-Endpunkte und die Mitte. Der Report
enthält relative RMS-Abweichung, absoluten Spitzenfehler, Korrelation und die
Browser-Kennung. Es vergibt kein automatisches klangliches Abnahmesiegel.

## Bekannte offene Punkte

- Native Resampler-Parität und Qualität des linearen Pitch-Resamplings sind offen.
- Die CPU-Messung stammt aus Node, nicht aus einem Worklet im Zielgerät.
- Kein physischer Audiotest und kein pauschaler Fix aller Instrument-Bursts.
- Ein kalter oder nicht zulässiger Sample-Start bleibt Legacy. Übernahme einer
  bereits gestarteten Legacy-Note beginnt nach ihrem beanspruchten Frontier.
- Bank-Residency gilt für die Playback-Sitzung, nicht als automatischer LRU-/Park-
  Mechanismus. Die festen Grenzen verhindern weiteres Wachstum; Stop/Token-
  Retirement gibt die Banken frei.
- Shared Aux und gemeinsame frühe Backend-Kosten-Zulassung folgen separat.
