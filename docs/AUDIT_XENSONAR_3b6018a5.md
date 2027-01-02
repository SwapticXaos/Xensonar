# Xensonar im Architektur-Audit

Grundlage ist [main bei 3b6018a5](https://github.com/SwapticXaos/Xensonar/tree/3b6018a59b117392f762f6db8d6da04b207ea51e). Die angegebenen Zeilen und Messungen beziehen sich auf diesen Stand. [Arbeitsauftrag für Gemini 4 Neon](GEMINI_4_NEON_PATCHPLAN.md) · [ausführbare Gegenproben](../tools/audit/xensonar-contracts.cjs)

## Was das Instrument zusammenhält

Die stärkste Idee ist, dass ein musikalischer Zusammenhang in einer anderen Darstellung weitergespielt werden kann. Eine Melodic-Loop-Figur wird in der Forge zum Carrier. Eine Aufnahme kann ihren Tonverlauf, ihre Transienten oder ihre Klangfarbe beisteuern. Im Wave Editor wird das Ergebnis selbst zum veränderbaren Material. Im Live Room kann dieselbe Geste über Maus, Taste oder Partikel eine andere Klangentwicklung anregen. Freie Stimmung, unregelmäßige Zeit und Offline-Betrieb gehören zum Produktversprechen.

Daraus folgen drei Qualitätskriterien, die ich vor der nächsten großen Funktion festschreiben würde.

1. **Wiedererkennen.** Ein gespeicherter Song soll auf einem zweiten Rechner dieselbe Klangentscheidung enthalten. Bei einer offenen lokalen Referenz muss er das vor dem Abspielen sagen.
2. **Verlässliches Spielen.** Ein Regler hat eine klare musikalische Bedeutung. Höhere Anschlagsenergie darf Obertöne verändern. Das Herunterziehen des Kanalpegels muss einen gehaltenen Ton absenken können, ohne einen neuen Anschlag zu erzeugen.
3. **Verlässliches Bearbeiten.** Nur die gültige Bearbeitung darf das Ziel verändern. Eine ältere Analyse oder ein abgebrochener Transfer darf keine neuere Entscheidung überschreiben. Die Quelle bleibt für Rücknahme, Vergleich und Repair verfügbar.

Heute kennen viele Räume ihre Nachbarn sehr genau. Wer einen Synth ergänzt, muss wissen, welche Lautstärkeformel vor der Registry lief, welche Sonderfälle den Partikelweg betreffen und ob der Song nur die ID speichert. Hier entsteht die teuerste Kopplung. Gemeinsame, überprüfbare Regeln für die Übergaben lassen den Engines mehr Freiraum für tatsächliche Klangunterschiede.

## Wie diese Architektur entstanden ist

| Spur in Git | Was sie erklärt | Was davon bleiben sollte |
|---|---|---|
| W31 `c04c6e22`, Live-Pfad `8b03b11f` | Die spielbare Anwendung und konkrete Laufzeitkorrekturen waren früh da. Verwaltungsarbeit im Spieltakt war schon damals ein Problem. | Schneller erster Ton und kontrollierte Arbeit pro Audioblock als eigene Prüfziele. |
| Quellbaum `9b3143b9`, Herkunftskarte `9d04b839` | Der bytegleiche Rundweg aus einer Standalone-Datei erklärt die Reihenfolge im `source-manifest.json`, kurze Symbole und Bereiche mit gemeinsamem Gültigkeitsbereich. Dateigrenzen sind teilweise historisch. | Ein offline nutzbares Artefakt, deterministischer Build, nachvollziehbare Herkunft. Interne Module dürfen mit klaren Ein- und Ausgängen wachsen. |
| Rich Transfer `b21dcdfc`, Lebenszyklen `3b0804fc`, Einheiten `5cb5562f` | Mehrere Räume teilen bereits Wiedergabe, Abbruch, Aufräumen und dimensionssichere Typen. | Diese kleinen gemeinsamen Bausteine als Vorbilder verwenden. |
| Holomorph `0e3898f5`, Typisierung `3fdf6603`, SIMD `3b6018a5` | Spezialisierte Audio-Engines, zusätzliche JS-Typinformationen und native Rechenkerne entwickeln sich gleichzeitig. | Referenzimplementierung in JS, messbare Klanggleichheit, verzögertes Laden und expliziter Ressourcenbesitz. |

Die letzten 100 Änderungen der ersten Elternlinie mit Berührung von `src` trafen die Wave-UI 21-mal, `rooms/lab.js` 18-mal, den Hauptteil von Spectral Paint 16-mal und den direkten Synth-Einstieg 12-mal. Das misst Änderungsdruck, einschließlich mechanischer Typisierungen. Es zeigt, wo schon ein kleiner stabiler Adapter viele spätere Eingriffe vereinfachen kann.

## Was bereits belastbar ist

- **Build und Verträge.** Der gebaute Stand ist bytegleich. Strict TypeScript und die Prüfung der Aufrufe aus dem JS-Bundle laufen durch. Der Binding-Scanner findet unter 131 erfassten global geschriebenen Symbolen keine Kollision. Er kann indirekte Zugriffe über gemeinsam genutzte Objekte übersehen.
- **Musikalische Berechnungen.** `src/ts/wave/meterMap.ts`, `waveTransferAndTransportMath.ts` und `src/ts/multitrack/multitrackEditMath.ts` zeigen die sinnvolle Trennung von Berechnung, Validierung und Oberfläche. Die Korrektheit einer Metrum- oder Tonartanalyse braucht zusätzlich annotierte Aufnahmen. Dieses Audit bewertet die Architektur.
- **Audio.** Die gezielten Tests für Holomorph, Schwebwerk, Forge-Transport, Structure Transfer und SIMD liefen lokal durch. Besonders wertvoll sind die Fälle für verspätetes Laden nach Note-off, laufende Ausklänge und abgelöste Transporte. Die SIMD-Tests vergleichen tatsächliche Samples für Werkspresets.
- **Grenzen.** Das Muster in `src/ts/core/units.ts` unterscheidet bereits 15 Einheiten. Die Räume können eigene Wertebereiche definieren. Das ist bei mikrotonalen Tonhöhen und frei gewählten Zeitabschnitten wichtig.

## Die drei unmittelbar reproduzierbaren Schwachstellen

Für sechs Fälle ruft `node tools/audit/xensonar-contracts.cjs` den Quellcode dieses Stands auf. Speicher, Timer und der wartende Worker sind kontrollierte Ersatzobjekte. Der Test braucht kein echtes Audiogerät und verändert keine Benutzerbibliothek. Er beschreibt die jeweiligen Schnittstellen. Wie häufig die Fälle in der UI auftreten, bleibt offen. Die sechs Befunde waren unter Node 22.24.0 und 24.22.3 identisch. Unter Node 22 bestanden zugleich alle 19 bisherigen Tests der drei Dateien `sound_panel`, `ts_mod08_room_bus` und `worklet_simd` zusammen.

### 1 · Verlust eines gespeicherten Sounds oder des aktuellen Entwurfs

**Höchste Priorität.** In [src/mix/01c_sound_panel.js](../src/mix/01c_sound_panel.js#L44) hält jeder Tab eine eigene Bibliothek und eine Map der Bearbeitungen. Ein Regler setzt einen 300-ms-Timer. Bei fremdem Schreiben invalidiert das Speicherereignis den Cache und benachrichtigt Leser. Der ausstehende Timer bleibt aktiv.

| Reihenfolge | Beobachtung nach erneutem Öffnen |
|---|---|
| A ändert den Factory-Pegel von 1 auf 2. B speichert einen eigenen Sound. A erhält das Ereignis. Timer A schreibt. | Der neue Sound von B fehlt. Pegel 2 ist da. |
| Gleiche Folge, ein Abonnent ruft beim Ereignis die Liste ab. | B bleibt erhalten. Der Entwurf von A ist auf 1 zurückgefallen. |

Beide Änderungen betreffen verschiedene Daten. Es gibt keinen musikalischen Grund, eine davon zu verwerfen. Ein echtes Beispiel für einen Abonnenten ist Holomorph in `04_library.js`, dessen `refresh()` in `06_engine.js:267` für aktive Lanes Parameter liest. Den lokal veränderten Teil getrennt halten, fremde Einträge bewahren, Konflikte am selben Sound sichtbar machen. Einfach nur den Timer zu stoppen verliert weiterhin den Entwurf. Lesen vor Schreiben allein garantiert bei zeitgleich schreibenden Tabs keine atomare Änderung.

### 2 · Abbruch und doppelte Annahme eines Raumauftrags

In [roomBus.ts](../src/ts/runtime/roomBus.ts#L138) kommt das Angebot vor der Abbruchprüfung. Beim Anmelden geht der Empfänger eine Momentaufnahme der Warteschlange durch. Der erste Aufruf kann diese bereits verändert haben.

| Probe | Ergebnis | Erwartung |
|---|---|---|
| Empfänger vorhanden, Signal schon abgebrochen | Zustellung und `true` | Kein Aufruf, `false` |
| Empfänger von 1 bricht 2 beim Leeren der Warteschlange ab | 2 meldet `false` und wird trotzdem aufgerufen | Nur 1 kommt an |
| Empfänger meldet während seiner Annahme einen weiteren Empfänger an | Zwei Aufrufe für eine Übergabe | Eine Annahme |

Konkreter Pfad ist `033-xen-multitrack-shared.js:211–221` nach `rooms/02d_lab_workspace_and_hearing.js:353–402`. Dort schützt `request.claimed` bereits gegen doppelte Bearbeitung. Ein doppelter Import in der UI ist damit nicht belegt. Kritisch bleibt die Zeit zwischen Annahme, Dekodieren, Öffnen und der späteren Token-Bindung. Die Gültigkeit gehört an den Punkt, an dem die Quelle ausgetauscht wird. Ein erfolgreiches `deliver` bedeutet nur, dass jemand den Auftrag angenommen hat.

### 3 · Die öffentliche Render-ID verliert ihre Wirkung

In [015c-xen-wave-dsp-w01.js](../src/post-oct/015c-xen-wave-dsp-w01.js#L3058) teilt `renderStaged` eine gemischte Effektkette auf. Für `gain → psyLabFx` mit der ID `mix` läuft der erste Worker unter `mix-0`. Während er wartet, liefert `cancel('mix')` tatsächlich `false`. Erst die Aufräumaktion `cancelDocument('d')` löst in dieser Probe den AbortError aus. Die Jobtabelle kennt während reiner Grapharbeit keinen zugehörigen Worker. Die Wave-UI übergibt zusätzlich ein Signal in `015d-xen-wave-ui-fx-and-transport-w01.js:1759`. Daraus folgt kein pauschaler Defekt ihres Stoppknopfs.

Der gleiche Pfad kopiert vor der Worker-Validierung alle Kanäle. Der Worker kopiert seine Eingabe nochmals. Bei fünf Minuten Stereo mit 48 kHz sind es je **109,9 MiB** für Float32, zusammen rund **220 MiB** zusätzliches Kopiervolumen vor dem ersten Rechenschritt. Das ist eine Rechnung über die beiden Kopien, keine Messung des höchsten Speicherstands. Auch eine mit Graph endende Kette durchläuft den finalen Worker. Vor einer Optimierung dessen Aufgaben für Pegel, Tail, Bereich und Ergebnis prüfen.

Ein Auftrag sollte die ganze Kette besitzen. Zuerst ID und Abbruch reparieren. Danach Eingabe ausleihen, genau eine private Arbeitskopie anlegen und allein deren Eigentum weiterreichen. Kein Transfer eines Puffers, den Undo, die Referenz oder eine andere Ansicht noch benötigt.

## Wo ich die Architektur gezielt verändern würde

### Die Identität eines Sounds gehört zum Song

Im SongSources-Pfad sammelt `src/mix/03_meta_menu__before_v2-session-store.js:145–185` Parameter und Quell-IDs. [Die Definitionen in Version 1](../src/instruments/05_entrophon_integration.js#L85) betten revisionierte Nodal- und Entrophon-Instrumente ein. Ein eigener Holomorph-Sound liegt dagegen in einer lokalen Bibliothek. Fehlt seine ID, warnt `src/holomorph/06_engine.js:183–187` in der Konsole und spielt Glass Orbit. Ein technisch korrektes Laden kann so zu einer anderen Instrumentierung führen. Das gilt für diesen Speicherpfad. Andere Exportformate wurden hier nicht vollständig geprüft.

**Konkrete Produktentscheidung.** Beim Speichern eines Songs werden die tatsächlich hörbaren Parameter eigener und veränderter Werksklänge einmal pro unterschiedlichem Stand eingebettet. Eine explizite Option „Lokaler Bibliothek folgen“ behält die dynamische Referenz. Beim Öffnen zuerst die Vollständigkeit melden, dann die songinternen Definitionen installieren. Lokale Bibliotheken bleiben unangetastet. Externe Plugins und fehlende Samples brauchen eine eigene, sichtbare Auflösung. Der erste vertikale Test ist ein Holomorph-Song in einem leeren zweiten Profil. So lässt sich das Konzept erproben, ohne alle Provider gleichzeitig umzubauen.

### Der Spieler entscheidet über Anschlag und Pegel

[DirectTrigger](../src/ts/live/synthRegistry.d.ts#L38) erlaubt freie Lane-Namen, mehrere kombinierbare Modusschalter und weitere Felder über `any`. `velocity` ist mit 0 bis 1 beschrieben. [Der Aufrufer](../src/audio/05b_wave_starter_attack_and_direct_synth.js#L858) bildet `rawVelocity` aus Geste, Slot und Anschlag. Er berechnet zusätzlich einen mit dem Lane-Pegel skalierten Wert von 0,03 bis 1,2. PsyLab liest `velocity` in `src/mix/02_performance_catalog.js:90`. Holomorph und Schwebwerk kennen getrennte Anregung und laufende Pegelsteuerung. Partikel durchlaufen weitere Sonderfälle in `audio/entrophon/02b_particle_fx_and_async_samples.js`. Allein aus der Untergrenze lässt sich keine hörbare Verletzung von Mute ableiten.

**Empfehlung.** Am Eingang die Geste einmal beschreiben. Quelle und Spielweise separat halten, etwa Tastatur plus Hold. Die Engine deklariert, ob sie den laufenden Pegel separat verarbeitet, einen geplanten Start unterstützt und welche Klanginformationen sie versteht. Ein Adapter bildet daraus den vorhandenen Aufruf. Keine pauschale Kappung auf 1. Kein zusätzlicher Gain hinter einem schon skalierten Klang. Erst die heutige Übertragungsfunktion einfrieren, dann bewusst hörbare Änderungen einzeln abhören.

Die frühere Lautstärkefrage wird damit ein Regressionstest. Velvet Core, gleiche Tonhöhe, identische Geste, Thunder aus, Gradienten neutral, gleiche Busse, getrennte Tests für Attack, Sustain und Release. Prüfen, was beim Herunterziehen des Reglers während des Tons passiert. Die neue Messung soll zwischen gewollter Klangdynamik, doppelter Skalierung und verschiedenen Ausgängen unterscheiden. Dieses Audit hat keinen erneuten Pegelfehler nachgewiesen.

### Lesbarkeit dort erhöhen, wo Entscheidungen zusammenlaufen

`src/app/forge/01_room_shell.js` umfasst 3.162 Zeilen. Hinter `REe` stehen unter anderem Live-Steuerung, Lane-Pegel und Provider-Synchronisation. Selbst der Pfadname führt beim Suchen nach dem Live-Mixer leicht in die Irre. Als ersten Schnitt die reine Entscheidung „welche Lane erhält welchen Pegel?“ um Zeile 2025 isolieren. Ein kleiner, benannter Adapter übernimmt die Synchronisation, der React-Effekt behält seine heutige Reihenfolge. Am Ende muss ein Leser von einem Regler bis zum wirksamen Gain gelangen, ohne den gesamten Raum nachzuvollziehen.

Für Wave bietet sich eine ähnliche Grenze zwischen dem **Plan einer Effektkette** und ihrer **Ausführung** an. Die Planung liefert eine Folge aus Worker-Gruppen und Graphschritten. Der Executor verwaltet Abbruch, Speicher und Revision. Der Editor entscheidet über die Übernahme. Die Algorithmen selbst behalten ihre lokalen Datenstrukturen. Für eine spätere Verbindung von Analyse, Extract Structure und Multitrack reicht zunächst eine gemeinsame Konvention für Quellrevision, Abtastrate, halboffene Framebereiche und die zugehörige Zeitkarte. Freie Ausschnitte und wechselnde Metren bleiben darstellbar. Ein starres Taktraster würde hier musikalische Information vernichten.

## Welche Typisierung sich noch lohnt

`tools/binding_audit.cjs` zählt 656 eigene JS/TS-Dateien. Im Manifest stehen 102 TS- und 435 JS-Dateien. 12,6 % des dort gemessenen Quellvolumens sind TS. Der Anteil sagt wenig über die Reichweite der Deklarationen und JSDoc-Typen. `tools/typecheck_app.cjs --unknown` prüft 13,3 MB, meldet 21.375 Aufrufe in TS, null Fehler an der Grenze und 16 % „unknown reads“ bei erlaubten 16 %. Gezählt werden im Wesentlichen Zugriffe und Aufrufe auf Empfängern vom Typ `any`. Das ist keine Zählung des sicheren TS-Typs `unknown`. Der JS-Check lässt implizites `any` zu. Die globale gerundete Quote kann lokale Rückschritte verdecken.

| Rang | Vertrag | Ein Fehler, den der Compiler künftig verhindern soll |
|---|---|---|
| 1 | Auftrag, Dokument, Revision und Puffereigentum | Eine Worker-Teil-ID wird als öffentliche Render-ID verwendet. Ein freigegebener Puffer taucht wieder als Quelle auf. Letzteres braucht ergänzend Laufzeitprüfungen. |
| 2 | Lane, Geste, Zeit, Pegel und Provider-Fähigkeiten | Millisekunden werden als Audiozeit gesendet oder ein Legacy-Pegel gelangt in den Anschluss für Anschlagsenergie. |
| 3 | Bekannte RoomBus-Themen mit zugeordnetem Payload, dazu bestätigtes Ergebnis | Sender und Empfänger erfinden für denselben String unabhängig verschiedene generische Typen. |
| 4 | Lokale Referenz, eingebetteter Stand, fehlende Quelle | Ein nicht aufgelöster Sound wird als spielbereite Definition behandelt. |
| 5 | Analysemerkmale und Transferplan | Ein Abschnitt aus einer veralteten Analyse wird ohne Prüfung einer neuen Quellrevision zugeordnet. |

Die höchsten absoluten Zugriffszahlen sind Wegweiser. Wave DSP hat 1.050, Spectral Paint Core 1.039, Multitrack DSP 936, Forge Donor/Audition 822, der Session Store 781. Der Spitzenreiter Xenpolar mit 1.582 ist generiert. Dessen Quelle bzw. Generator bearbeiten. Priorität haben häufig berührte Stellen mit hohem Schadenspotenzial. Ein TS-Modul soll mindestens einen heute möglichen falschen Aufruf im Negativtest zurückweisen. An Dateiformaten, Worker-Nachrichten und WASM-Exports braucht es zusätzlich echte Eingabeprüfungen. Private Schleifenvariablen und pauschale Typbehauptungen stehen ganz hinten.

## Laufzeit und Auslieferung

Ein eigener Durchlauf von `node tools/bench_holomorph.cjs` unter Node 24.22.3, 24 Stimmen einschließlich acht reduzierter Stimmen, je 450 Aufwärmblöcke und 1.500 Messblöcke zu 128 Frames. Werte jeweils JS → SIMD.

| Abtastrate | Zeitbudget pro Block | Median in ms | 99. Perzentil in ms | Blöcke über Budget |
|---|---:|---:|---:|---:|
| 44,1 kHz | 2,902 | 1,145 → 0,790 | 3,637 → 2,519 | 29 → 9 |
| 48 kHz | 2,667 | 1,136 → 0,875 | 3,478 → 3,691 | 64 → 69 |
| 96 kHz | 1,333 | 0,693 → 0,484 | 3,028 → 2,426 | 165 → 47 |

SIMD ist erhaltenswert. Der Median sinkt überall. Ein einzelner Durchlauf unter geteilter CPU-Last erlaubt bei 48 kHz keine Aussage über eine systematische Verschlechterung. Gemessen wurde der Kernel ohne tatsächlichen Audiographen, Desktop-Treiber oder Audiogerät. Die Zahlen sind kein Nachweis für Knistern. Als Nächstes den wirklich aktiven Rechenpfad einmal nach Initialisierung melden, einschließlich stiller Rückfälle auf JS. Im Browser und auf Ubuntu Desktop bei gleicher Last wiederholen. Erst nach Ursachenbefund an Stimmenzahl, Blockplanung oder Qualität arbeiten. Keine Protokollierung oder Speicherallokation pro Sample einführen.

`index.html` hat 11.335.888 Bytes. Bis zum zweimal hinterlegten Budget von 11.350.000 bleiben **14.112 Bytes**. Quellen sind `tools/arch_check.cjs:32` und `tests/ts_bundle_and_storage_v2.test.cjs:240`. Eine gemeinsame Budgetdefinition plus Bericht pro Abschnitt würde echte Kostentreiber zeigen. Getrennt messen, was die Datei vergrößert, was vor dem ersten Ton ausgewertet wird und wie viel Speicher nach dem Schließen eines Raums verbleibt. Lazy Loading innerhalb der Einzeldatei verringert unter Umständen den Startaufwand, ohne die Datei zu verkleinern.

## Was die Tests tatsächlich aussagen

Lokal bestanden TypeScript, JS-Grenzprüfung, `node tools/arch_check.cjs` (6/6) und `node tools/build.cjs --check`. Die normale GitHub-Auswahl wird über `tests/GREEN_NODE_TESTS.txt` gesteuert. Im [Lauf für den untersuchten Commit](https://github.com/SwapticXaos/Xensonar/actions/runs/53268514495) waren Unit-Tests, Index-Abgleich und Firefox-Smoke zum Prüfzeitpunkt grün. Die zusätzliche lokale Auswahl enthält absichtlich auch Tests außerhalb dieser Liste.

~~~bash
node --test --test-concurrency=2 tests/{worklet_simd,holomorph_realtime,ts_mod08_room_bus,ts_mod49_capability_registry_and_binding_audit,scale_archive,song_instrument_definitions,song_source_config_p2,omega_particle_selection_epoch,forge_transfer_transport,wave_structure_transfer,schwebwerk_upgrades}.test.cjs
~~~

Node meldete 43 bestandene und 9 fehlgeschlagene Ergebnisse, einschließlich zweier als Ganzes gescheiterter Testdateien. Alle Fehler liegen in drei Dateien außerhalb der regulären Auswahl.

- `omega_particle_selection_epoch` sucht die alte Textgrenze `$2e=()=>{` bis `,ax=`. Sein eigentliches Szenario A → B → A wird gar nicht erreicht.
- `song_source_config_p2` und `song_instrument_definitions` fehlen in ihrer isolierten VM zunächst die aktuellen Zahlenhelfer. In einer temporären Gegenprobe mit echtem `numeric.ts` und `startup/01_shared_numeric.js` bestehen 7 von 8 P2-Fällen. Übrig bleiben der Factory-Aufbau bei `IT(Fd(), 0)` und im anderen Test die Erwartung eines eingebetteten Entrophon-Instruments für einen Composer ohne eigene Instrumentbank. Die fachliche Erwartung des letzteren ist vor jeder Anpassung zu klären.
- `worklet_simd.test.cjs` besteht, fehlt aber ebenfalls in der Liste. Der Hash neben den eingebetteten Bytes prüft deren Konsistenz. Ein reproduzierbarer Neuaufbau aus den C++-Quellen mit festgelegter Toolchain wäre ein zusätzlicher Schutz.

**Entscheidung.** Zuerst Speicherverlust, abgebrochene Raumübergaben und Render-Abbruch absichern. Parallel die fehlenden Prüfungen aktivieren. Dann die tatsächliche Identität einer Aufnahme und eines gespielten Sounds über Raumgrenzen hinweg sichern. Eine großflächige Umschreibung des Bundles würde den Zusammenhang zwischen Risiko und überprüfbarem Nutzen verwischen.
