# Große Audiopuffer bei der Wave-Wiedergabe

Ergänzung zu P01 auf XenSonar `ab5d3e6`. Der [Referenzpatch](neon-reference/WavePreview.patch) wurde in einer isolierten Kopie mit P00, P01, P01b und P01c geprüft. Für die spätere Integration gilt diese Entscheidung vor der allgemeinen P01-Empfehlung zum Umgang mit großen Wave-Puffern.

## Integration der ersten Patchrunde

Der lokale Arbeitsstand enthält die Vorschau sowie die zugehörigen Puffer-, Hold- und Spektrogrammkorrekturen. Die Integration gibt den Vorschaupuffer auch bei Austausch des geladenen Dokuments frei. Bei einem Wechsel der Spectral-Paint-Sitzung wird die Vorschau selbst dann neu gebunden, wenn eine Revisionsnummer erneut vorkommt. Die Referenzpatches unten beziehen sich weiterhin auf die ursprüngliche Basis.

Im neu gebauten Linux-Desktop hat `native/desktop/tests/selftest_wave_preview.js` acht Quellen mit einer vorbereiteten 16-MiB-Fassung verbunden. Die Shell bestätigte genau einen Binär-POST mit HTTP 200 und beendete sich mit Status 0. Der separate Rendervergleich prüft die hörbaren Float32-Werte. Die kuratierte Suite bestand mit 197 von 197 Einträgen, dazu fünf CTests und der ASan-/UBSan-Lauf der Offline-Kerne.

## Entscheidung

Der Wave Editor behält **eine fertige native Vorschau pro Editor und Kontext**. Der erste Aufruf überträgt die planaren Samples. Jeder weitere Start derselben Fassung erzeugt eine eigene Quelle, bindet dieselbe native ID und wählt Start und Länge. Pro Wiederholung fallen weder ein vollständiger Vergleich noch ein zweiter JS-AudioBuffer oder eine weitere PCM-Übertragung an. Der Nutzen ist unabhängig von der Länge der Aufnahme. Das Instrument und die frei veränderbaren WebAudio-Puffer verwenden weiterhin ihren eigenen Pfad.

Der Übergang ist in `src/post-oct/015d-xen-wave-ui-w01.js` bei `_previewBufCache` und in `native/desktop/Resources/native_audio_shim.js` bei `_prepareWavePreview` gekapselt. Das bisherige Binärformat und der native Graph genügen. Die private Vorschau liefert einen internen Wiedergabeknoten, dessen öffentliche JS-Eigenschaft `buffer` leer bleibt. Sie darf nur dort verwendet werden, wo der Editor lediglich verbindet, startet und stoppt.

| Möglichkeit | Korrektheit und Kosten | Urteil |
|---|---|---|
| Stichproben | Änderungen einzelner Samples bleiben unentdeckt | verwerfen |
| Vergleichskopie vergrößern | Vollständiger Scan je Start, Speicher wächst mit Arbeitsmenge, neue Grenze verschiebt das Problem | nur als begrenzter Rückfall |
| Hash oder Merkle-Baum | Ohne sichere Kenntnis aller Schreibzugriffe müssen trotzdem alle Seiten gelesen werden. Ein Hash allein liefert keinen exakten Gleichheitsbeweis. | für unkontrollierte Ansichten ungeeignet |
| Veröffentlichten Stand einmal nativ ablegen | Eine vollständige Übertragung je neuer Fassung, konstante Arbeit für weitere Starts | bevorzugt für Wave |
| Geänderte Seiten an eine unveränderliche Basis anhängen | Reduziert auch Übertragungen pro Edit, benötigt Bereichsprotokoll und native Speicherverwaltung | spätere Optimierung bei nachgewiesenem Bedarf |

## Was die Messung zeigt

Zwei Läufe mit jeweils acht Starts pro Stereo-Puffer, 48 kHz. Vergleich mit dem exakten P01-Pufferpfad mit 32 MiB Vergleichsbudget. Die Zahlen beziehen sich auf die P01-Referenz, **kein Vergleich mit dem fehlerhaften Stichprobenverfahren auf Main**.

| Größe | P01 gesamt | Wave gesamt | zusätzlicher Vergleichsspeicher Wave | Median der sieben Wiederholungen P01 / Wave, je Lauf |
|---|---:|---:|---:|---|
| 4 MiB | 4 MiB | 4 MiB | 0 | 1,42 / 0,024 ms und 1,77 / 0,030 ms |
| 36 MiB | 288 MiB | 36 MiB | 0 | 68,51 / 0,007 ms und 38,55 / 0,009 ms |
| 96 MiB | 768 MiB | 96 MiB | 0 | 154,56 / 0,007 ms und 274,08 / 0,012 ms |

[Messlauf 1](neon-reference/wavecheck.jsonl) · [Messlauf 2](neon-reference/wavecheck2.jsonl). `native:false` bedeutet hier normaler P01-Pfad auf dem nativen Shim, `true` der neue Wave-Zweig. Der Test lädt die echte Vorschaufunktion, den Shim und den Transport in Node-VMs. Er zählt die Bytes bei XHR.send und führt die planare Packung aus. XHR und JUCE-Bridge sind Testdoubles. Die Zeitergebnisse umfassen die synchrone JS-Arbeit und schwanken mit Speicherallokation und Systemlast. Sie sind keine Eingabe- oder Ausgangslatenzen. Der Speicher des Dokuments, des Transportpakets und des C++-Graphen bleibt erforderlich.

Der erste Start von 96 MiB kostete schon für den neuen JS-Pfad 65,6 bzw. 104,9 ms. **Das erste Laden und jeder tatsächliche Versionswechsel bleiben Optimierungsziele.** Bei Wechseln zwischen Original und Bearbeitung verdrängt der Pilot die bisherige Fassung. Erst anhand realer A/B-Nutzung entscheiden, ob ein zweiter begrenzter Platz gerechtfertigt ist.

## Korrektheit und Grenzen

1. Kontext, Zustand des Dokuments, Dokumentrevision, Modus, Kanäle samt Identität und Länge, Rate sowie Spectral-Preview-Revision entscheiden über Wiederverwendung. Die Auswahl ist nur ein Ausschnitt. Bei den vom Editor wiederverwendeten Kanalarrays muss jeder Schreibabschluss die entsprechende Revision ändern. Vor Produktivfreigabe alle Schreiber einschließlich Scratch, Undo-Verzweigung, Effektrender und Originalwechsel prüfen. Bei unklarer Herkunft den exakten P01-Pfad nehmen. Keine automatische Behandlung beliebiger AudioBuffer als unveränderlich.
2. Je neue Fassung eine eigene Ressourcen-ID. Alte ID erst nach erfolgreicher lokaler Übergabe der neuen zurückgeben. Der Graph bindet in `native/graph/xg_buffer.cpp` eine geteilte Referenz. Bereits aufgenommene Stimmen behalten ihre Daten, auch wenn der Editor die ID freigibt. Der Versuch rendert vier aufeinanderfolgende Quellen im echten Linux-`xg_render`. Der rechte Kanal liefert 0,25 / 0,25 / 0,5 / 0,75 nach Wiederholung, Dokumentedit und Spektraledit. Drei Uploads und drei Freigaben, doppelte Freigabe bleibt wirkungslos.
3. Der Transport übernimmt heute die Bytes synchron. Bei einer Umstellung auf asynchrones Laden den Stand vor weiterer Mutation sichern, seine Übernahme quittieren und nur bei noch gültigem Play-Token binden. Bei Kontextwechsel, Fehler und Abbruch alte Antworten verwerfen und Speicher freigeben. Die JSON-Rückfallroute garantiert momentan keine Empfangsquittung. Das bisherige HTTP-Limit von 256 MiB gilt weiter.
4. Die Referenz prüft den eigentlichen Wiedergabepfad ohne die vollständige GUI. Vor Integration Cold-/Warmstart, mehrfaches Öffnen, Kontextende und Freigabe, fehlgeschlagenen Upload und Speichermaximum bei laufender alter Quelle unter WebKitGTK messen. Der browserseitige Standardpfad bleibt erhalten. Der Versuch verwendet die vorhandenen Editor-Revisionen und darf erst nach Prüfung ihrer Vollständigkeit als allgemeiner Vertrag gelten.

## Empfohlener Folgeschritt für Sol

Zunächst die Referenz mit expliziter Freigabe beim Dokumentwechsel und nachgewiesenen Revisionsregeln absichern. Eine unveränderte Auswahländerung darf über acht Starts genau einen Upload auslösen. Danach für den ersten Upload einen abbrechbaren, begrenzten Vorbereitungsjob nach Abschluss eines Edits prüfen. Mehrere überholte Stände vor dem Packen zusammenfassen. Keinen Transfer je Pointer-Event. Das Triggern braucht den letzten freigegebenen Stand, die Bedienung darf während des Ladens weiterlaufen. Bei häufigen lokalen Edits erst nach Profilierung einen zweiten Pilot mit unveränderlichen nativen Seiten und kopierten geänderten Bereichen bauen. Das direkte Überschreiben bereits spielender Daten schließt die obige Referenz aus.

## Reproduktion in einer Kopie

Die Dateien des Pakets im Repository relativ zur Wurzel ablegen. Die vier Basispakete gemäß B0 des [Patchplans](PATCHPLAN_NEON_2026-12-13.md) anwenden. Danach mit vorhandenem Release-Renderer aus B3 ausführen.

```bash
git apply --check docs/neon-reference/WavePreview.patch
git apply docs/neon-reference/WavePreview.patch
node tools/build.cjs
python3 tools/build.py --check
node tools/native-ab/neon_contracts.cjs build/neon/graph/xg_render --check
node tools/native-ab/wave_preview_check.cjs build/neon/graph/xg_render
node --test tests/{desktop_linux_parity,desktop_live_latency,spectral_native_queue,forge_dirty_raster,spectral_cursor_perf,ts_mod08_room_bus,synth_registry_and_mpe,spectral_playback_sync}.test.cjs
```

Geprüft mit Node 22.24.0. Die fünf Patches wurden auf frischen Quelldateien erneut angewendet und die resultierenden Dateien mit der Versuchskopie verglichen. 11/11 Vertragsproben, 83/83 ausgewählte Subtests und identische Auslieferung beider Builder. Kein vollständiger neuer Desktop-Build, kein erneuter Gesamtlauf von npm test.
