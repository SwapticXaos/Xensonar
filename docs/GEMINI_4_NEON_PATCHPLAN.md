# Gemini 4 Neon · Patchplan für Xensonar

Arbeitsbasis [3b6018a5](https://github.com/SwapticXaos/Xensonar/commit/3b6018a59b117392f762f6db8d6da04b207ea51e) · [Befunde und Messungen](AUDIT_XENSONAR_3b6018a5.md)

## Direkter Arbeitsauftrag

> Beginne mit N01. Prüfe den Diff seit 3b6018a5 gegen das heutige main, besonders SoundStore und seine Aufrufer. Reproduziere beide Speicherfälle vor jeder Änderung. Überführe die Fälle in die reguläre Testsuite. Erhalte das synchrone Spielgefühl, die bisherigen IDs und das Lesen alter Bibliotheken. Liefere einen einzeln testbaren Patch mit Vorher/Nachher-Nachweis, Dateiliste, offenen Risiken und Rückweg. Bearbeite weitere Pakete getrennt. Falls sich ein Fall inzwischen erledigt hat, belege ihn mit einem Regressionstest und überspringe die entsprechende Produktänderung.

Die Diagnose gehört nach `tools/audit/xensonar-contracts.cjs`. Bei einem frischen Checkout zuerst `npm ci --prefix tools/slim`. Der Ausgangsstand meldet bei `node tools/audit/xensonar-contracts.cjs` sechs Abweichungen. Die Option `--check` setzt dafür Exitcode 1. Nach N01 sollen vier, nach N02 eine und nach N03 keine Abweichungen bleiben. Diese Zahlen gelten für die angegebene Reihenfolge auf der Ausgangsbasis. Für die Abnahme zählt jeder einzelne Fall. Der Test mit dem wartenden Worker prüft die Jobverwaltung und führt keinen DSP aus.

| Paket | Risiko im heutigen Produkt | Voraussetzung | Größe |
|---|---|---|---|
| N01 · SoundStore | Verlust gespeicherter Arbeit | sofort | mittel |
| N02 · RoomBus | abgebrochener oder mehrfach angenommener Auftrag | sofort | klein für Bus, mittel für Editor |
| N03 · Wave-Auftrag | Abbruch greift nicht über alle Stufen | sofort | mittel |
| N04 · Testabdeckung | fehlender Nachweis bei Änderungen | parallel ab Beginn | klein je Suite |
| N05 · Wave-Speicher | unnötige Kopien, hohe Last bei langen Dateien | N03 | mittel |
| N06 · Live-Vertrag | abweichende Pegel und Zeitsemantik bei neuen Providern | N04 | mittel je Provider |
| N07 · Song-Klang | Song klingt in anderem Profil anders | N01 und Songtests aus N04 | groß, vertikal teilen |
| N08 · Echtzeit und Build | unbekannte Lastspitzen und knappes Dateibudget | Messung sofort, DSP-Änderung nach N04 | klein für Messung |

### N01 · Speichern ohne verlorene parallele Änderungen

**Dateien** — `src/mix/01c_sound_panel.js`, `src/ts/live/soundPanel.d.ts`, `tests/sound_panel.test.cjs`. Gegenprobe mit `src/holomorph/04_library.js`. Alle Familien über denselben Store prüfen.

1. Zwei unabhängige Store-Instanzen mit gemeinsamem Speicher, kontrollierten Timern und realer Reihenfolge der Speicherereignisse testen. Ein Durchlauf mit synchronem Leser, einer ohne. Den Fall `pagehide` vor dem Timer ergänzen.
2. Persistierten Ausgangsstand, lokale Änderungen je ID und die daraus angezeigten Werte trennen. Änderungen und eindeutiges Zurücksetzen als einzelne Operationen erfassen. Bei Fremdänderung zuerst die lokale Differenz sichern. Leser dürfen sie durch `load()` nicht löschen. Alle Schreibpfade einschließlich Save As, Import, Commit, Remove und Pagehide betrachten.
3. Bei unabhängigen IDs den aktuellen Stand zusammenführen. Bei Änderung derselben ID oder Löschung während eines lokalen Edits die fremde Version bewahren und den lokalen Entwurf als Konflikt zur Verfügung stellen. Dem Nutzer „als Kopie sichern“ anbieten. Keine Wiederbelebung gelöschter Einträge durch einen alten Timer. Bei Speicherfehler den Entwurf behalten und den Fehler sichtbar melden. Ein eingereihter Timer ist keine Speicherbestätigung.
4. Eine Revisionsprüfung um `localStorage` garantiert keine Atomarität. Für den ersten Patch die beiden nachgewiesenen Abläufe schließen. Für echte Gleichzeitigkeit einen separaten Test mit zwei Seiten desselben Origins hinzufügen. Bei Bedarf Änderungen in voneinander getrennten Schlüsseln sichern oder transaktional speichern. Keine stille Migration im ersten Fix.

**Abnahme** — Nach erneutem Öffnen existieren der neu gespeicherte Sound und der Pegel 2. Gleichzeitige Änderungen derselben ID gehen sichtbar in Konflikt. Test für Quotenfehler, keine Benachrichtigungsschleife, kein zusätzlicher Speicherzugriff pro Reglerbewegung. Rückweg über das unveränderte V1-Leseformat.

### N02 · Ein Auftrag, höchstens eine Annahme

**Dateien** — `src/ts/runtime/roomBus.ts`, `tests/ts_mod08_room_bus.test.cjs`. Integration separat in `src/post-oct/033-xen-multitrack-shared.js`, `src/rooms/02d_lab_workspace_and_hearing.js` und dem von dort aufgerufenen Material-Intake-Decoder.

- Bereits abgebrochene Signale vor dem ersten Angebot abweisen. `ttlMs: 0` darf weiterhin sofort an einen verfügbaren Empfänger zustellen.
- Beim Leeren einen Eintrag vor fremdem Code reservieren. Wiedereintritt in dasselbe Thema darf ihn nicht erneut sehen. Nach Ablehnung oder Ausnahme nur noch gültige Einträge in ursprünglicher Reihenfolge anbieten. Die Zustandsübergänge für Abbruch während eines Callbacks ausdrücklich testen. Pro Eintrag genau ein Abschluss, Timer und Abort-Listener lösen. `publish` bleibt ein Broadcast.
- Die drei Gegenproben plus Ablehnung, Ausnahme, Ablauf, Queue-Überlauf und verschachtelte Registrierung mit zwei wartenden Einträgen abdecken. Annahme und erfolgreiche Anwendung im Editor bleiben zwei getrennte Zustände.
- Zweiter Commit mit Integrationstest für Clip A → Abbruch während Decode → Clip B → verspäteter Abschluss A. Vor dem Austausch des Dokuments die aktive Generation prüfen. Weder der alte Bus-Auftrag noch der Event-Fallback darf B ersetzen. Dialog für ungesicherte Arbeit, Ablehnung, normale Übergabe und Rückgabe an den richtigen Clip prüfen.

**Abnahme** — Nach Abbruch kein verspäteter Dokumentwechsel, keine hängende Zusage, `pending() === 0` nach Abschluss. Bei Problemen lässt sich die Integration unabhängig vom Bus-Fix zurücknehmen.

### N03 · Öffentliche Render-ID über die ganze Kette erhalten

**Dateien** — `src/post-oct/015c-xen-wave-dsp-w01.js`, `src/post-oct/015d-xen-wave-ui-fx-and-transport-w01.js`, zugehörige Typen in `src/ts/wave`. Einen kleinen Test `tests/wave_render_lifecycle.test.cjs` in die reguläre Liste aufnehmen.

1. Einen internen Besitzer pro öffentlicher ID anlegen. Er kennt Dokument, Revision, eigene Generation, externes Signal und die gerade aktive Unteroperation. Öffentliche und interne IDs getrennt halten. Ein echter Auftrag namens `mix-0` darf nie mit einem Kind von `mix` kollidieren.
2. `cancel(id)`, `cancelDocument`, `dispose`, externes Signal und Ersatz durch gleiche ID auf denselben Abschluss führen. Bei verspätetem `finally` nur die eigene Generation entfernen. Nicht abbrechbare Grapharbeit darf fertig rechnen, danach weder publizieren noch die nächste Stufe starten.
3. Vor und nach jedem asynchronen Übergang Gültigkeit prüfen. Fortschritt und Resultat verwenden die öffentliche ID. Historie, Auswahl und Dokument erst beim gültigen Commit ändern.

**Abnahme** — Worker allein, Graph allein, Worker → Graph → Worker. Jede Stufe einzeln anhalten, abbrechen und verspätet antworten lassen. Kein verwaister Worker, kein verspäteter Fortschritt, kein Eingriff in ein anderes Dokument. Erfolgsfälle behalten Samples, Effektberichte und Tail-Länge. Die Kopierstrategie in diesem Patch gleich lassen.

### N04 · Tests reparieren und in die CI bringen

- Der Gegenlauf mit Node 22.24.0 war grün. `worklet_simd.test.cjs` auf dem jeweiligen Zielstand erneut prüfen und in `tests/GREEN_NODE_TESTS.txt` aufnehmen. Zusätzlich die vorhandenen Skripte `tools/native/build_{holomorph,schwebwerk}_wasm.sh` mit fixierter Compiler- und Linker-Version in einem separaten Job ausführen. Generierte Bytes mit dem Commit vergleichen.
- Den Test `omega_particle_selection_epoch` auf die aktuelle Controller-Definition, `tests/helpers/load_section.cjs` und den echten Guard aus `omega_async_sample_ownership` umstellen. Den alten Decode wirklich nach dem Rückwechsel A → B → A auflösen. Einen Test mit absichtlich deaktivierter Generationsprüfung scheitern sehen.
- Für `song_source_config_p2` und `song_instrument_definitions` den gemeinsamen VM-Aufbau aus kompiliertem `src/ts/core/numeric.ts` und `src/startup/01_shared_numeric.js` herstellen. Dann die tatsächlichen Factory-Abhängigkeiten laden. Bei `entrophonComposerSourceFields` prüfen, wer eine nur referenzierte Songdefinition im Composer sichern soll. Beide Wege mit und ohne eigene Bank über den echten Export und erneutes Laden testen. Bei hörbarem Verlust Produktfix getrennt einreichen.

**Abnahme** — Jede reparierte Datei einzeln in die grüne Liste aufnehmen. Keine abgeschwächten Assertions und keine künstlichen Musikdaten als Ersatz für den realen Controller. Ein Bericht über nicht ausgewählte Tests und ihren Grund macht die Lücke künftig sichtbar.

### N05 · Eine Kopie weniger vor dem ersten Worker

Ein reiner TS-Planer gruppiert die Stufen. Der Executor validiert Kanäle, PCM-Limit, Bereich und Abbruch vor dem ersten Kopieren. Dokument und Undo halten die Quelle. Für den ersten Worker genau eine private Kopie verwenden. Seiteneffekte bei Graphen zuerst klären, später nur exklusive Puffer transferieren. Views auf gemeinsamem ArrayBuffer und überlappende Teilbereiche mitprüfen. Die letzte leere Worker-Stufe erst nach einem Äquivalenztest ändern.

**Abnahme** — Für fünf Minuten Stereo bei 48 kHz mit Worker vor Graph eine volle Kopie bzw. 115.200.000 Byte weniger vor dem ersten Worker nachweisen. Zusätzlich Spitzenbelegung und Laufzeit separat protokollieren. Mono, Stereo, Randauswahl, Teilansicht, alle drei Tail-Modi, Abbruch, Undo und erneute Wiedergabe prüfen. Bei deterministischen Ketten PCM bitgleich, bei abweichenden nativen Graphen Toleranz vorher aus Wiederholungsmessung festlegen. Bei Problemen den neuen Speicherpfad isoliert zurücknehmen.

### N06 · Den Live-Einstieg verständlich machen

Erst einen reinen TS-Adapter vor `__xenDirectSynthNote` entwickeln. Die bisherige Eingabe bleibt am Rand kompatibel. Intern kanonische Lane, Quelle, Spielweise, Schlüssel, Frequenz, Audiozeit, Gate-Dauer, Anregung, Pegel und optionalen Gradienten unterscheiden. Einheiten aus `src/ts/core/units.ts` einsetzen. Mit Negativtests Millisekunden als Audiozeit und einen Legacy-Pegel als Anregung verbieten. Neue Provider dürfen unbekannte Zusatzfelder nicht über einen offenen Index einschleusen.

Vorhandene Formeln parallel im Test vergleichen. Zuerst PsyLab als Beispiel für skalierten Anschlag, danach Holomorph als Beispiel mit separatem Kanalpegel. Die Lane-Berechnung aus `src/app/forge/01_room_shell.js` isolieren. Währenddessen Reihenfolge der Hooks, Scheduling und Gain-Rampen bewahren. Erst dann Fähigkeiten für Partikel im Provider beschreiben und Sonderfälle schrittweise entfernen.

**Abnahme** — Gleiche Geste mit Tastatur und Wellenstarter bei neutralem Gradient, dann mit Gradient. Velvet Core und Glass Orbit, Pegel 0, Referenzpegel und Maximalwert, Hold, Release, Preview, Partikel, verspätetes Laden und Panic. Pro Fall Provider-Aufruf und tatsächlich ausgegebenen Pegel getrennt erfassen. Keine neue Allokation im Audio-Callback. Jede Provider-Umstellung einzeln rücknehmbar.

### N07 · Einen portablen Holomorph-Song durchgängig beweisen

> Erledigt, für alle vier Familien: `docs/PATCH_SONG-SOUNDS-01.md`.

Zuerst die aktuelle Abweichung mit zwei getrennten Profilen zeigen. In A eigene Variante und verändertes Werkspreset speichern. Song in B ohne lokale Sounds laden. Vor dem ersten Ton aufgelöste Parameter, ID, Version und Warnungen prüfen. Danach einen optionalen Provider-Codec für Holomorph entwickeln. Er kapselt Erfassung, Validierung und Auflösung. Beim Öffnen in einer vorbereiteten Songbank validieren und erst dann gemeinsam übernehmen. Auflösung in allen benutzten Lanes prüfen. Bibliotheksaktualisierung darf einen eingebetteten Stand nicht unbemerkt ersetzen.

**Abnahme** — Hörbare Einstellungen in B identisch. Gleichnamige lokale Sounds bleiben unverändert. V1 bleibt lesbar, unbekannte Versionen und beschädigte Daten führen zu keiner halben Installation. Die vorhandene Grenze von 512.000 JSON-Zeichen berücksichtigen. Kompatibilitäts- und Exportstrategie vor dem dauerhaften Schreiben eines neuen Formats dokumentieren. Rückweg durch abschaltbaren neuen Writer bei erhaltenem Reader.

### N08 · Messen, bevor sich Klang oder Qualität ändern

Aktiven JS- oder SIMD-Pfad einmal pro Engine-Initialisierung samt Rückfallgrund erfassen. Je fünf abwechselnde Läufe pro Variante, 44,1/48/96 kHz, acht und 24 Stimmen. Gleiche Presets und Last, kalter erster Ton separat. Median, p95, p99 und Blöcke über Zeitbudget dokumentieren. Browser und Ubuntu Desktop mit echtem Ausgang separat ausweisen. Läuft parallel ein nativer Treiber oder ein Rack, Route und Puffer dokumentieren. Einen einzelnen Cloud-Zeitwert nicht als CI-Schranke verwenden.

Die Einzeldateigrenze aus einer gemeinsamen Quelle lesen. Im Build die größten Änderungen je Abschnitt anzeigen. Zeit bis zum ersten Ton sowie nach zehn Raumwechseln verbliebene Worker, Worklets und Speicher prüfen. Bei steigender Last den Besitzer isolieren, bevor weitere globale Caches dazukommen.

## Übergabe je Patch

~~~bash
npm run typecheck
node tools/typecheck_app.cjs --unknown
node tools/audit/xensonar-contracts.cjs
node tools/build.cjs
node tools/build.cjs --check
node tools/arch_check.cjs
git diff --check
~~~

Zusätzlich die betroffene Testsuite und vor Integration `./tools/run_tests.sh` ausführen. Bei Raumwechseln, Speicherung und Audio den realen Browserpfad testen. Für reine Teständerungen reicht der Build-Abgleich. Generiertes `index.html` aus dem zusammengeführten Quellstand neu bauen. Keine manuelle Zusammenführung komprimierter Blöcke. Für jeden Patch den Basiscommit, den vorher fehlschlagenden Fall, den neuen Messwert, die verbleibende Unsicherheit und den Rückweg festhalten.
