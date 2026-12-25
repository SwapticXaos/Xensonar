# XenSonar EXP03 R16 — Sample-Voices: Zuständigkeit und nächster Backend-Schritt

Stand: 2026-10-04. Basis: R15 `349b3d07916e0259393274860225408d2b55536e`.

## Ziel und tatsächlicher Umfang

Musikalische Information bleibt bis zum benötigten Klang als Daten erhalten. Ein
persistenter Sample-Renderer soll langfristig die pro Grain erzeugten
BufferSource-/Gain-Paare ersetzen und die Note bei einem stockenden Main Thread
weitertragen. R16 befestigt dafür zuerst die bestehende Note/Grain-Zuständigkeit
und nutzt die schon vorhandene gemeinsame Aufräumlogik.

R16 schaltet keinen persistenten Sample-DSP frei. Der produktive Sample-Pfad
bleibt der bisherige Web-Audio-Renderer. Raw Resident bleibt der bestehende
Renderer für rohes Material; Synth-Samples bilden einen anderen musikalischen
Vertrag.

## Reproduzierter Befund und Reparatur

1. **Wiederholte Fenster:** R15 erzeugt beim erneuten Aufruf eines identischen
   Sample-Fensters erneut sämtliche Grains. Reguläre, rechtzeitig fortlaufende
   Coordinator-Fenster werden bereits weitergeschoben; der tieferliegende
   Renderer besaß aber keine eigene Absicherung gegen Wiederholung/Überlappung.
   R16 hält pro Note den ersten noch nicht beanspruchten Grain-Index und lehnt
   frühere Indizes vor Node-Erzeugung ab.
   Notendauer und Tuning werden beim ersten akzeptierten Fenster festgehalten,
   einschließlich eines ausdrücklich fehlenden Tunings (`null`). Dadurch kann
   eine spätere Änderung der Eingabe denselben Index nicht auf ein neues Raster
   verschieben. Eine neue Wiedergabesitzung übernimmt die neuen Werte; laufende
   Noten verwenden ihre ursprüngliche Dauer als Raster- und Gain-Referenz.
   Die vom Coordinator angeforderte Fenstergrenze bleibt maßgeblich dafür,
   ob weitere Grains angefordert werden. Pitch-Steuerung
   für zukünftige Grains bleibt weiterhin fensterweise verfügbar.
2. **Verspätete Fenster:** Der R15-Sample-Renderer kann BufferSource-Starts aus der
   Vergangenheit an Web Audio übergeben. R16 beginnt auf dem ursprünglichen
   Notenraster frühestens bei der aktuellen Audiozeit und prüft jeden Grain vor
   Materialisierung nochmals gegen die Audiozeit. Versäumte Grains werden
   verworfen, Quellfortschritt und Notenphase werden nicht nach hinten verschoben.
3. **Wiedergabesitzung:** Die Note gehört nun zur stabilen `tokenRef`, deren
   aktuellem Token, zum AudioContext und zum Ausgang. Neue React-Ref-Hüllen
   ändern den Besitzer nicht. Ein Token-/Context-/Ausgangswechsel verwendet
   keine alte Noten-Panner-/Kurveninstanz weiter. Die Stop-Grenze entfernt
   die Sample-Sitzungsdaten ausdrücklich.
4. **Aufräumen:** Der reale Synth-Sample-Aufruf verwendet den bestehenden
   `makeRootFollowMaterialGrainRegistrar`. Source und zugehöriger Gain werden
   gemeinsam bei `onended` entfernt; derselbe gemeinsame Reaper dient als
   Fallback. Der Panner bleibt noteneigen und behält seine bisherige Lebensdauer.
   Die bisherige Registrierung bleibt für direkte Aufrufer ohne Grain-Registrar
   verfügbar.

### Kostenwirkung und Grenzen

Der reale Sample-Pfad benötigt keinen separaten Timeout pro Grain-Gain mehr.
Der Verhaltenstest registriert zwölf Grain-Paare bei genau einem Reaper-Timer.
Der Noten-Panner behält seinen eigenen Timer. Die Node-Anzahl rechtzeitig
geplanter Grains bleibt in R16 gleich; bei Wiederholungen entfallen doppelte
Nodes. Eine allgemeine CPU-/Latenzverbesserung oder physisch behobene Bursts
wurde damit noch nicht gemessen.

## Vertrag für den persistenten Sample-Pilot

### Musikalische Zuständigkeiten

| Information | Zuständigkeit und Verhalten |
| --- | --- |
| Notenidentität | Wiedergabe-Token + Context + Route + Note-ID + ursprünglicher Notenbeginn; die PCM-Bank muss zusätzlich eindeutig referenziert werden. |
| PCM | Kalt vorbereitete Bank, eindeutige Source-ID, begrenztes Speicherbudget; Original-PCM bleibt für den bisherigen Renderer verfügbar. |
| Notenraster | `rootFollowSampleElasticPlan.ts` ist die Referenz: Beginn, Grain-Index, Spacing, Qualität, Modus und Tuning. Schedulergrenzen beenden keinen Grain. |
| Source-Zeit | Original-Notenfortschritt, Offset, Ausschnitt, Source-Ende und gegebenenfalls Microcut-Suche. Kein Neustart bei einem Controlfenster. |
| Pitch | Note-/Sample-Anker und lokale Pitch-Kurven; aktuelle Root-Steuerung beeinflusst künftig gestartete Grains. Ein bereits gestarteter Grain behält seinen vorgesehenen Rate-Verlauf. |
| Gain | Hann-Fenster mit 160 Referenzpunkten, Überlappungsfaktor, Peak, Fade-in/out und kombinierte notenlokale Gain-Felder. |
| Pan | Die bisherige Pan-Semantik einschließlich der Unterscheidung von Mono- und Stereo-Eingang. |
| Tails | Jeder gestartete Grain behält PCM und Gain-Zustand bis zu seinem Ende. Effekt-Tails gehören den nachgeschalteten Effekt-Bussen. |
| Stop | Transport-Stop beendet die betreffenden Sample-Stimmen und gibt bestätigte Bank-/Pool-Zuständigkeiten zurück. Alte Nachrichten können keine neue Sitzung starten. |

### Vorbereitung, Übergabe und Rückfall

1. **Cold/Preparing:** PCM und Programme werden außerhalb des Angriffs vorbereitet.
   Der bestehende Renderer plant weiter. Scheduler und Keyboard warten nicht
   auf Ready. Bei fehlender Fähigkeit oder Speicherreserve entsteht keine
   Warteschlange für spätere Catch-up-Arbeit.
2. **Ready:** Ein bestätigter Bankbeleg enthält Source-ID, Token, Context,
   Kanalzahl, Framezahl und Samplerate. Ready allein besitzt noch keine Grains.
3. **Reservierte Zukunftsgrenze:** Die Übergabe benennt die erste noch nicht
   beanspruchte Grain-Position und deren ursprüngliche Audiozeit. Ab dem Absenden
   der Reservierung darf der bisherige Renderer genau diesen Bereich nicht
   zusätzlich starten. Alte Grains bleiben bei ihrem ursprünglichen Besitzer.
4. **Owned:** Der bestätigte Renderer erzeugt neue Grains selbst entlang des
   noteneigenen Rasters. Bei stockendem Main Thread laufen bekannte Noten mit
   dem zuletzt gültigen Steuerzustand weiter. Ein später Steuerwert darf keine
   vergangenen Grains oder Anschläge nachholen.
5. **Drain/Rückfall:** Der Renderer beendet die Erzeugung zukünftiger Grains an
   einer belegten Grenze; aktive Grains dürfen ausklingen. Der bisherige Renderer
   übernimmt erst die bestätigte, noch unbesetzte Zukunft. Ein Drain-Beleg der
   alten Sitzung kann keine neue Sitzung verändern.
6. **Fehler ohne Beleg:** Fehler- oder Timeout-Nachrichten erlauben keine
   Wiederholung bereits reservierter Grains. Unbekannte Zuständigkeit muss vor
   einer neuen Materialisierung durch eine sichere zukünftige Grenze oder
   nachweisliche Beendigung aufgelöst sein. Bereits hörbare DSP-Ausfälle können
   dabei eine Lücke erzeugen; ein nachträglicher Burst ist keine Reparatur.

### Ressourcen und Ausführungsort

Der Pilot soll die vorhandenen Raw-Resident-Prinzipien für Identität, Bankbudget,
Bestätigungen, Token-Abgrenzung und Freigabe weiterverwenden. Der Raw-Loop-DSP
darf nicht ungeprüft als musikalisch identischer Sample-Voice-DSP behandelt
werden. Die unterschiedliche Source-Geometrie und notenlokalen Hüllkurven sind
konkrete Verträge.

Eine PCM-Kopie oder ein Worklet-Modul pro Grain ist ausgeschlossen. Eine
PCM-Kopie pro gleichzeitig erklingender Note ist ebenfalls keine tragfähige
Konsolidierung. Die nächste Umsetzung muss eine vorbereitete Bank innerhalb
ihres Besitzbereichs mit mehreren begrenzten Note-/Grain-Slots teilen und den
bisherigen Ausgangsweg beibehalten. Das konkrete Pool-Limit folgt aus dem
zulässigen Tuning und den gleichzeitig zugelassenen Noten; keine erfundenen
allgemeinen Voice-Kosten. Unzureichende Kapazität wird vor Übergabe erkannt.

## Adversarialer Abnahmevertrag für die nächste Umsetzung

| Prüfung | Erforderlicher Nachweis |
| --- | --- |
| Normalbetrieb | Vollständige Grain-Geometrie und Gain-Kurven gegen R15/R16; anschließend Browser-Audio gegen den bisherigen Renderer. |
| Format/Pitch | Mono/Stereo, 44,1/48 kHz, abweichende PCM-Samplerate, niedrige/hohe Rates, sehr kurzer Ausschnitt und EOF. |
| Musikalische Felder | Pitch- und Gain-Felder kombiniert; flowing/grainy, Fragment, Jitter und Microcut; extreme erlaubte Tunings. |
| Fensterwiederholung | Kein Grain-Index doppelt; keine Nodes oder Slots für verworfene alte Arbeit. R16 liefert bereits die ausführbare Referenz. |
| Main-Stall | Eine bereits bekannte lange Note erklingt im DSP weiter; verspätete Steuerwerte erzeugen keine Catch-up-Grains. |
| Arm-Belege | Verspätete/vertauschte/fremde Ready-/Owned-Nachrichten, Arm knapp vor Deadline, Processorerror vor/nach Besitzübernahme. |
| Rückfall | Exakte noch freie Zukunftsgrenze; laufende alte Grains behalten ihre Tails; keine Verdopplung. |
| Schneller Wechsel | Sample-A→B, OFF→ON, Context-Ersatz und Token-Wechsel während Preparing/Ready/Arming/Owned/Drain. |
| Ressourcen | Grenze vor PCM-Kopie und Slot-Zulassung; fehlende Release-Bestätigung gibt keine neue Bankreserve frei; bestätigte Freigabe genau einmal. |
| Klang | Browser-Offline-Audiovergleich plus Instrument-Hörtest. Graph-/Shell-Parität allein qualifiziert keinen eigenen Resampler. |

### Spezifikationsgrenze

Die [Web Audio Recommendation](https://www.w3.org/TR/webaudio-1.0/), insbesondere
AudioBufferSourceNode und Abschnitt 6.3.3, ist die technische Referenz für
Buffer-Wiedergabe und Pan. Für Pan definiert sie unterschiedliche Berechnungen
bei Mono- und Stereo-Eingang. Für den künftigen Source-DSP muss die tatsächliche
Browser-Ausgabe als zusätzliche Referenz dienen. Übereinstimmende
Grain-Zeitpunkte belegen noch keinen identischen Klang.

## Reihenfolge ab R16

1. PCM-/Note-Pool und Besitzwechsel mit diesem Vertrag konkretisieren; zuerst
   ausführbare DSP-/Bridge-Tests, dann ein abgegrenzter Sample-Pilot. Ohne
   Audio-Paritätsbeleg bleibt dessen Aktivierung ausdrücklich opt-in.
2. Shared Aux: Route-Generation, Voice-/FX-Tails, Context-Wechsel und endliche
   Freigabe; anschließend ein einzelner Wave-Pilot.
3. Gemeinsame frühe Zulassung anhand der wirklichen Backend-Kosten, mit
   Foundation-Vorrang und Verwerfen aktueller sekundärer Arbeit bei Engpass.
4. Optionales Active→Tail→Parked→Dispose nur, wenn danach noch relevanter
   Spielraum fehlt.

Bestehende Diagnosen dienen punktuellen Regressionen. Dieser Schritt benötigt
keine neue dauerhafte Mess- oder Shadow-Architektur.
