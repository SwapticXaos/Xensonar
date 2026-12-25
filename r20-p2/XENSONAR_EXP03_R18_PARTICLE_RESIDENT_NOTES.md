# R18 – Architektur und wichtige Entscheidungen

## Wo die Kosten lagen

Der aktive Pfad ist `useAppNexusAudioActionSurfaceBoundary` →
`particleNexusToneOrchestrator` → Planung/Zulassung →
`particlePlaybackDispatch`. Ein normaler Ton erzeugte Oscillator, Lowpass und
Gain. Jede Körper-Oszillatorstimme erzeugte Oscillator, Bandpass, Highpass,
Lowpass und Gain. Dazu kamen deren Verbindungen, AudioParam-Automation und
Cleanup. Die Effektgeräte selbst waren bereits über Ensure-Funktionen
wiederverwendet; R18 migriert diese Geräte nicht.

| Bestandteil | R18 warmer Pilot | Direkter Pfad |
| --- | --- | --- |
| Partikel-Synthton | 1 gepoolte Stimme / 1 Filterstufe; vorbereitetes Datenrecord | 3 Nodes |
| Verzögerter partikeleigener Körperton | 1 gepoolte Stimme / 3 Filterstufen | 5 Nodes |
| Sofortiger Körperton | Direkter Renderer | 5 Nodes |
| Partikel-Rauschakzent | Bestehender Renderer mit bereits vorbereitetem Shape-Cache | Source, Highpass, Bandpass, 2×-WaveShaper, Gain |
| Körperrauschen | Bestehender Renderer | Source, 3 Filter, Gain |
| Partikel-Sample / Room-Effects / Keyboard | Keine R18-Migration | Bisheriger Besitzer und Renderer |

R18 bedeutet daher eine konkrete Verringerung der kurzlebigen Audio-Graphs,
keine pauschale Beseitigung sämtlicher Audioarbeit.

## Daten vor Audio

`particleResidentPrepared.ts` definiert die begrenzte Wellenformbank und einen
festen 40-Float64-Record. `particlePreparationWorker.ts` erzeugt sine, square,
sawtooth und triangle kalt aus Fourier-Koeffizienten. Für jede maximale
Harmonischenzahl gibt es eine eigene Tabelle. Eine feste Normalisierung pro
Wellenform gilt für alle Frequenzen; das Bankmaximum ist 127 Harmonische bei
2.048 Phasenpunkten plus Wrap-Sample. Die Bank ist kein laufender PCM-Stream.

Vor dem Record werden Frequenz-/Detune-Umrechnung, typabhängige Biquad-
Koeffizienten, Attack-Steigung, Decay-Faktor und das erste fraktionale
Decay-Sample berechnet. Filterarithmetik folgt den Definitionen des
[Web-Audio-Standards](https://www.w3.org/TR/webaudio-1.0/#filters-characteristics):
Low-/Highpass-Q verwendet dB, Bandpass-Q den linearen Resonanzwert. Die
Waveform-Koeffizienten stehen im selben Standard unter
[Oscillator Coefficients](https://www.w3.org/TR/webaudio-1.0/#oscillator-coefficients).

`particleResidentCore.ts` besitzt 64 feste Record-/Zustandsplätze und einen
512-Frame-Scratch. Pro hörbarer Stimme liest es die passende Tabelle,
interpoliert, berechnet 1–3 Filterstufen, führt die vorbereitete Hüllkurve fort
und summiert in die gewählten Ausgänge. Keine Wellenform-Erzeugung, Sinus-,
Cosinus-, Exp-/Pow-Aufrufe oder neue Typed Arrays im Renderpfad. Filterzustände
verwenden Float64, Stufenausgaben und Bus-Summierung Float32. Eine Stimme
behält ihre Phase und Decay-Zustände über beliebige erlaubte Blockteilungen.

## Übergabe, Attack und Routing

`particleResidentBridge.ts` wärmt außerhalb des Anschlags vor. Ein noch kalter
oder nicht unterstützter Besitzer beansprucht keine Stimme. Der direkte
Renderer erhält diesen Anschlag vollständig. Ein warmer Besitzer reserviert
vor der vorhandenen Zulassung einen Slot-/Filter-/Port-Kredit. Der Übertrag
kommt danach vor jeglicher nativen Stimmen-Erzeugung.

Die bestehende `safeApplyAttack`-Zeitrechnung wird im Datenrecord mit denselben
Zeitmarken abgebildet. Der Core akzeptiert nur noch nicht verpasste Anfänge.
Eine Überschreitung innerhalb der Nachrichtenstrecke gibt die Zulassung frei,
spielt aber diesen alten Anschlag nicht erneut. Ein bereits verspäteter
Produzentenrequest behält seine bisherigen 20-ms- bzw. Hüllkurven-Grenzen.

Für den Körper wird nur eine ausdrücklich `renderClass:'particle'` markierte,
bereits verzögerte Stimme mit ausreichendem Vorlauf übernommen. Ein sofortiger
Körperanfang wird nicht künstlich nach vorn gepuffert. Die vorhandene Reihenfolge
von Intro-, Main-, Rausch- und Körperanteilen bleibt bestehen.

Jede Stimme trägt eine 16-Bit-Routenmaske. Ausgänge verbinden sich zu den
bestehenden Main-/Aux-/Körperzielen. Gemeinsame Ziele behalten eine Verbindung;
idle Slots können bei geänderter Topologie wiederverwendet werden. Die
Ref-Zahl jeder Route bleibt bis zum tatsächlichen Stimmen-Endbeleg positiv,
auch wenn ein Tail den DSP schon verlassen hat und der Main-Thread seinen
Beleg noch nicht verarbeitet hat. So kann keine neue Stimme einen laufenden
Tail auf ein anderes Effektgerät umleiten.

## Lifecycle und Fehler

Ein Main-Claim, dessen Record übertragen wurde, bleibt exklusiv. Der
Processor kopiert in einen festen DSP-Platz und gibt den übertragbaren Buffer
mit `Consumed` zurück. `Ended` löst die bestehende Tonregistrierung oder das
Körper-Lease. Doppelte Command-IDs erzeugen keine zweite Stimme; ein Duplicate
darf das Lease des Originaltons nicht freigeben.

Ein gemeinsamer Watchdog überwacht ausstehende Belege. Für bereits bestätigte
Stimmen richtet er sich nach der Audio-Uhr: eine pausierte valide Hüllkurve
wird nicht allein durch verstrichene Wandzeit abgebrochen. Bei Fault wird der
Node zuerst getrennt. Die noch offenen Leases werden idempotent freigegeben;
ein fehlerhafter Release-Callback darf weitere Freigaben nicht verhindern.

Der Bankkredit bleibt bis zum Stop-Beleg oder zur Context-Schließung bestehen.
Ein Context-/React-Cleanup während Modul-/Worker-Vorbereitung verhindert einen
späten Aufbau. Ein Remount erhält eine neue Session. Die letzten acht
beendeten Besitzer behalten einen kleinen Statusbeleg; der vorhandene
Diagnoseexport enthält `particle_resident_diagnostic.json`. Keine laufende
Worklet-Abfrage, kein Audio-Mitschnitt und kein Schatten-Stimmenplan.

## Was die Belege nicht behaupten

Die 296 unabhängigen R17-Komponentenvergleiche belegen Datenvertrag und
Hüllkurven-Timing. Der separate Sinusvergleich begrenzt den getesteten
analytischen Filter-/Gain-Abstand auf unter 1e-6. Beides belegt nicht die
browsernative Tabellen-/Antialiasing-Parität für alle Wellenformen.

Der 96-Fälle-Browservergleich verwendet den eingefrorenen R17-Renderer in
OfflineAudioContext und den produktiven R18-Core. Er wurde erstellt und auf
Syntax geprüft. Seine Ausführung und die tatsächliche Live-Geräteabnahme
stehen offen. Der Node-CPU-Smoke prüft Kapazität und Rechenaufwand des Cores;
er vergleicht keine nativen Browser-CPU-Zeiten. Keine Default-Umschaltung aus
diesen begrenzten Belegen ableiten.
