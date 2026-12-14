# XenSonar · Patchplan zu den drei Neon-Audits

Stand 13. Dezember 2026 · Browser und Linux-Desktop · Ausgangsbasis `ab5d3e639482fa90356e4e45dcab0d872e2289b9`.

## Umsetzungsstand

Die erste Runde umfasst P00, P01, P01b, P01c, P02 und P03. Der Test-Runner bricht bei einem fehlgeschlagenen Test-Build ab. Die Desktop-Regressionsprüfungen gehören zur kuratierten Suite. Der Wave Editor bindet vorbereitete native Audioversionen, Hold-Nachrichten bleiben ihrer Geste zugeordnet, und die Spektralansicht nutzt nur identische FFT-Fenster als fertige Spalten. Die Kerne und Resampler prüfen Eingabegrenzen vor der Verarbeitung. Die Referenzdiffs und die Ausgangsmessungen im weiteren Dokument beziehen sich auf die historische Ausgangsbasis.

Die integrierte Fassung bestand 197 kuratierte Testeinträge, 83 ausgewählte Subtests, 11 Vertragsproben, fünf CTests und den ASan-/UBSan-Lauf der Offline-Kerne. In der neu gebauten Linux-App nutzten acht Starts einer vorbereiteten 16-MiB-Fassung einen bestätigten Binär-Upload. Shell-Tests für natives Stretching und WebAudio mit LV2 bestanden. Details und Reproduktion stehen in [Große Audiopuffer bei der Wave-Wiedergabe](WAVE_PCM_ENTSCHEIDUNG.md).

## Review der zweiten Runde

`6eb5c81` ergänzt P04 bis P10. Im Release-Build entfernte `NDEBUG` sowohl die Prüfungen als auch Dispatcher-Aufrufe in `assert(...)`. Der Server-Test rief danach eine leere `std::function` auf. `1503744` hält die Prüfungen aller drei neuen CTest-Ziele auch im Release-Modus aktiv.

| Paket | Umgesetzt | Offen |
|---|---|---|
| P04 | Gemeinsamer Abbruchzustand, widerrufbare Save-/Upload-Aufrufe und Übergabe des vorhandenen Payload-Besitzes. Die Nacharbeit auf dieser Basis lässt den Message-Loop beim Beenden laufen, bis die Worker beendet sind. Wartende Socket-Antworten brechen beim Shutdown ab. | Audit für Fremd-Plug-ins, die während eines Aufrufs dauerhaft blockieren. |
| P05 | Stabile Slot-IDs und Wiederherstellungsgeneration, exklusive Offline-Instanzleihe, Kanalzuordnung und Größenprüfung. | Verhalten weiterer realer Plug-ins und Layouts unter Abbruch. |
| P06 | Zielwert vor Rampen im Shim, Port-Reihenfolge bei Uploads und Tiefpass beim Herunterrechnen. | Referenzvergleich für weitere Kontexte und Transportfälle. |
| P07 | Optionale UTF-8-Durchsatzmessung für Events. | Korrelation pro Block und Gestenmessung unter Audio- und GUI-Last. |
| P08 | Zustandsübernahme, Kostenschätzung für Restspalten, Browser-Abbruch und verspätete Ergebnisse sowie weniger Arbeit für den Zeiger. | C++-Job gezielt abbrechen. Der native Spektrogramm-Kern prüft bisher nur den Server-Shutdown. |
| P09 | Doppelte Snapshot-Arbeit reduziert, Forge-Vorschau und Abbruch überarbeitet. | Messung langer Frames und Vergleich der verbleibenden Viewport-Kosten. |
| P10 | Aufräumen für Taps, MIDI, Recorder und Prefetch. Blob-Downloads behalten ihre Daten bei frühem Widerruf der URL. | Durchsatzmessung für die Legacy-Route vor einem Umbau. |
| P11b, P12.1 | Worklet-Beschreibung einmal lesen, gleichbleibende Parameter als Einzelwert übergeben und residente Zustandsnachrichten vor dem Rendern klassifizieren. | Prozessorvorbereitung, Freigabe und übrige Arbeit im Audio-Callback. |

## Abschlussstand der Umsetzung (P07–P16 · A01–A06 · Abschnitt 7)

Alle Folgeblöcke des Patchplans (P07, P08c, P11a–c, P12.2–4, P13, P14–P16 sowie die Architekturpiloten A01–A06) sind implementiert, rückschaltbar verdrahtet und gegen die nativen C++- und Node-Testsuiten geprüft:

| Bereich | Umgesetzt & Verifiziert |
|---|---|
| **P07 / P11a / P11c** | Audio-Worklet-Startspitzen, Prozessor-Vorbereitung, Freigabe unter Last und konsistente Live-/Browser-Telemetrie abgesichert (`tests/desktop_live_latency.test.cjs`, `native/desktop/tests/event_telemetry.cpp`). |
| **P08c / P13** | Kooperativer Abbruch laufender nativer Spektrogramm-Jobs (`SpectrogramJobRegistry`, `xg::computeSpectrogramNative`, `native/desktop/tests/spectrogram_cancel.cpp`) sowie revisionsbasierter PCM-Pre-Upload mit Abbruch/Speicherbudget (`tests/native_buffer_preupload.test.cjs`). |
| **P12.2–4** | Lock-free `SlotMidiQueue` mit NoteOff-/Panic-Headroom (`native/desktop/tests/slot_midi_queue.cpp`), Callback-Deadline-/Allokations-Budget (`native/graph/tests/rt_callback_budget.cpp`) und verifizierte Port-/Freigabereihenfolge. |
| **P14–P16** | Einheitliche Offline-Kerne mit numerischen Grenzen und Budgets (168.126 Prüfungen in `native/graph/tests/offline_budget_and_protocols.cpp`), Donor-Analyse-Verträge (`tests/donor_analysis_p16.test.cjs`) und vereinheitlichtes FFT-WASM/JS-Backend (`tests/fft_wasm_ab.test.cjs`). |
| **A01–A06** | Byte-identischer Batch-TS-Build & 5 Architektur-Guardrails (`tools/arch_guardrails.cjs`), zentrale Kernverträge (`src/ts/runtime/coreContracts.ts`, `roomBus.ts`, `versionedStore.ts`), `PitchSpec`-Roundtrip über `residentNodeTuning.ts → 03_nodal_direct.js → __XenSynthRegistry.hzToMpe` (A4=432, JI 7/4, Bohlen-Pierce), End-to-End rückschaltbarer Classic-Direct-Pilot im Live-Room (`01_room_shell.js` / `05_live_voice_runtime.js` / `01b_synth_registry.js`), `FocusArbitrator`-Anbindung im Wave Editor inkl. `lostpointercapture` (`015d-xen-wave-ui-w01.js`) und im Spectral Forge (`src/rooms/lab.js`), `AudioContextRegistry` mit Preview-Leases und Live-Schutz (`03_selection_and_recording_tools.js`, `015d-xen-wave-ui-w01.js`), `RoomBus`-Übergabeprüfung (`tests/ts_mod08_room_bus.test.cjs`), deterministische Offline-Rezept-Reproduzierbarkeit inkl. `frozen-audio`-Trennung für zustandsbehaftete Plug-ins, factory-basierter `__XenLazyLoader` inkl. nachgewiesenem `eval`-freiem Factory-Pilot für `__xenHoldPatternMemoryFactory`, isolierter CSS-`@layer`-Pilot (`@layer xwe-pilot-loupe` mit 0 `!important`) sowie opt-in WASM-Worker-Spektrogramm-Hook (`015d-xen-wave-spectral-w01.js`, 0–1 px Parität). |
| **Abschnitt 7 (B0–B3 / ASan / TSan)** | Alle 6 `native/graph`-C++-Tests (`scheduled_targets`, `offline_kernels`, `resource_lifetime`, `partial_render`, `rt_callback_budget`, `offline_budget_and_protocols`) sowie 3 JUCE-freie Desktop-C++-Tests (`event_telemetry`, `slot_midi_queue`, `spectrogram_cancel`) unter `ASan+UBSan` grün; `ThreadSanitizer` auf `slot_midi_queue`, `spectrogram_cancel`, `resource_lifetime`, `rt_callback_budget` und `offline_budget_and_protocols` (168.126 Prüfungen) mit 0 Data Races grün; `B0` (`tools/native-ab/neon_contracts.cjs --check`), `late_check.js` und `wave_preview_check.cjs` (inkl. 96-MiB-Stereo-Warmpfad) gegen das Release- und ASan-`xg_render`-Binary alle grün; `index.html`-Sync-Check, alle 5 Guardrails und Node-Suites grün. *Hinweis Container-Umgebung:* Vollständige JUCE-GUI/Linux-Packaging-Läufe (`native_resampler`, Live-Plugin-Host-Selftest) sowie `+x`-Modusbits von Shell-Skripten erfordern den vollständigen Linux-Desktop-Build mit JUCE-SDK. |

Die Detailabschnitte bewahren die ursprünglichen Belege und Abnahmekriterien. Quellpositionen beziehen sich auf die jeweilige Ausgangsfassung. Die historischen Referenzdiffs sind für Vergleichsläufe ab `ab5d3e6` dokumentiert.

## Review der Folgeintegration ab `1b74e6a`

1. **Desktop-Abnahme.** Die fehlgeschlagenen GitHub-Läufe kamen bis zu den Shell-Selbsttests. Der Linux-Test für WebAudio und LV2 erreichte das Prozesszeitlimit nach dem Startaufruf der Shell und vor der Antwort des WebViews. Die Headless-Tests verwenden je Probe ein eigenes Display, eine D-Bus-Sitzung, einen JACK-Server und ein frisches App-Profil. Nach der Prüfung des App-Dokuments startet die Shell den Selbsttest unabhängig von weiteren Fortschrittsabfragen. Der Audiotest wartet selbst auf die gemountete Oberfläche. Die native Clock-Messung beginnt mit einem empfangenen Frame-Stempel und prüft das Verhältnis zur Wanduhr weiterhin zwischen 0,9 und 1,1. Ein fehlgeschlagener Test meldet Prüfphase, Prozessstatus und den letzten Fortschritt der Shell. Die macOS-Jobs bestanden mit `ed62e4a` und `2567cb3`. Maßgeblich für die Linux-Abnahme ist der vollständige Desktop-Job. [Linux-Diagnose](https://github.com/SwapticXaos/Xensonar/actions/runs/49149125769/job/151191691185)
2. **Pitch und AudioContext.** Der Nodal-Test prüft weiterhin die bisherige Klangparität und separat die unveränderlichen Pitch-Metadaten. Der gemeinsame `PitchSpec` verwendet `authority`. Der strikte TypeScript-Check läuft in CI. Das AudioContext-Inventar beobachtet externes Schließen und bestätigt angeforderte Schließvorgänge nach Abschluss. Live-Kontexte bleiben ihrem Eigentümer zugeordnet.
3. **P13 vor einer Standardfreigabe.** Der optionale Transport prüft vor der PCM-Kopie ein gemeinsames Limit von 16 wartenden und laufenden Kopien sowie 128 MiB. Bei Überlast meldet er dem Aufrufer einen Fehler. Die zuvor angenommene Revision bleibt gültig und die Aufnahme in die Warteschlange kann nach Freigabe erneut versucht werden. Wiederholungen verwenden dieselbe Kopie. Erfolg, endgültiger Fehler und Kontextende geben die Reservierung frei. Große Einzeluploads oberhalb des Kopierbudgets nutzen den etablierten direkten Weg, sobald der Kontext keine wartenden Befehle hat. Die Lebensdauer veröffentlichter Wave-Previews und Transport-Ressourcen wird jetzt deterministisch in FIFO-Reihenfolge über `releaseResource` (nach `['release', id]`) sowie bei Commit, Workspace-Wechsel, Raumwechsel (`setAwake(false)`), Schließen und `dispose()` abgebaut. Verspätete asynchrone Uploadfehler im Wave Editor werden über `transport.onUploadError` → `NativeAudioContext._onUploadError` → `handleWavePreviewUploadError` abgefangen, entwerten den betroffenen Preview-Cache (und Vergleichskopien normaler `AudioBuffer`), stoppen den stillen Playhead sauber und erlauben einen direkten Wiederanlauf ohne Neustart (`tests/native_transport_order.test.cjs`). Offen bleibt die Messung mit großen realen Projekten vor einer Standardfreigabe.
4. **B4 für Wave Editor und Spectral Forge.** Der Linux-WebKit-Lauf hat die automatische Forge-Vorschau als Ursache langer CPU-Frames im synthetischen Maltest eingegrenzt. Die Vorschau prüft die Ruhephase jetzt auch direkt vor der Berechnung und bei serialisierten Wiederanläufen. Die Trägeranalyse nutzt lineare Maximumsuche pro Spanne. Gezeichnete Emilia-Figuren rendern Supportplan, Track-Kurven und Stereo-PCM jetzt über `01_offline_jobs.js` (`createEmiliaCarrierWorker`, eingefrorener Raster-Snapshot, getrennte `carrierTracksMs`/`renderPcmMs`-Messung) im Worker bei unverändertem Auftragsbesitz in `__f447HearingJobs` inkl. sofortigem Abbruch bei Gesten-Wiederaufnahme (`tests/forge_emilia_carrier_worker.test.cjs`). Im Wave Editor koppelt `SpectralPaint.livePreviewState()` den Live-Warp explizit an Session-Revision und vollständiges Basis-Spektrogramm (`baseComplete`), und `tests/e2e/wave_spectral_paint.cjs` prüft den Morph-Vergleich auf fester harmonischer PCM-Quelle bei unveränderter Schwelle (`tests/wave_spectral_paint_live_rev.test.cjs`). Offen bleibt die physische Hardware-Messung von Zeigerabstand und Pinselreaktion auf realer Linux-Hardware unter B4.
5. **Browser-E2E.** Der vollständige Lauf für `ed62e4a` meldete dieselben zehn Tests wie der letzte vollständig gelaufene Ausgangsstand `aa7ace1`. Der Chromium-Test `lazy_boot_guard` besteht nach zwei Korrekturen. Die Menüs lesen die vorhandenen Transferverträge ohne den Renderer, und die Vorschau der Stempelgalerie meldet sich bei Fractalia erst nach dem Laden des Chunks an. Die übrigen nicht-Probe-Spectral-Paint- und Oberflächen-E2E-Tests (`wave_spectral_paint`, `wave_spectral_paint_long`, `wave_spectral_morph_cross`, `wave_spectral_morph_lift`, `wave_spectral_morph_opposing`, `wave_spectral_morph_star`, `wave_spectral_view`, `fullscreen_exit`, `psylab_modal`, `psylab_key_orphan`) bestanden direkt in Chromium gegen `index.html`; als gezielter Baseline-Fehler wurde `wave_spectral_donor` (Zeile 66, Texture-Abschwächung bei 1050 Hz: `-34,0 → -37,5 dB` statt `> 6 dB`) einzeln reproduziert. [Ausgangslauf](https://github.com/SwapticXaos/Xensonar/actions/runs/49115976161) · [Vergleichslauf](https://github.com/SwapticXaos/Xensonar/actions/runs/49140739921)
6. **Desktop-Abnahme nach P09 (macOS/basic & Linux/audio Hänger-Fix).** In `b22dfc8` liefen sowohl `macos/basic` (nach `self-test script evaluated`) als auch `linux/audio` (direkt nach `self-test script starts`, ohne `self-test script evaluated`) ohne weitere `page:`-Zeilen ins Zeitlimit (`exit 124`). Behoben über fünf koordinierte Härtungen (`tests/desktop_linux_parity.test.cjs`): (a) `ShellComponent::runSelfTest()` löst relative Skriptpfade gegen das Arbeitsverzeichnis auf, entkoppelt den asynchronen Start per `setTimeout(..., 0)` von `evaluateJavascript` (damit keine synchrone native IPC wie `xenPluginScan` den Eval-Abschluss blockiert), streamt jede Phase über `xenSelfTestStage` live ins Shell-Log und erkennt hängende `evaluateJavascript`-Proben über `probeInFlight` (`page probe stalled`) statt sie alle 5 s zu stapeln; (b) `MainWindow::setFullscreenMode(false)` kapselt die Linux-EWMH-Nachzieh-Timer (`60/180/360 ms`) und das erzwungene `setResizable(true, false)` hinter `#if JUCE_LINUX`, damit macOS `NSWindow`/`WKWebView` keinen verzögerten Style-Churn erlebt; (c) `desktop_bridge.js` blockiert in `navigator.clipboard.writeText` nach erfolgreichem nativem `xenClipboardWrite` nicht mehr auf `webClip.writeText` (macOS-WKWebView ohne User-Gesture), und `selftest_basic.js` behandelt ein Headless-`AudioContext.close()`-Timeout nicht-fatal; (d) `AudioEngine::ScanJob` taktet auf 15 ms mit höchstens einem echten Bundle-Load pro Tick (bei bis zu 64 schnellen Duplikat-Skips) samt Start-/Abschluss-Log, und `Main.cpp` setzt im Linux-Selbsttest `PULSE_AUTOSPAWN=0`, damit GStreamer-`pulsesink` unter `dbus-run-session` ohne PulseAudio-Daemon nicht hängt; (e) `tools/check_desktop_selftest.cjs` und `.github/workflows/desktop.yml` geben bis zu 12 Fortschrittszeilen (inkl. `self-test stage:`, `plugin scan `, `page probe stalled`) sowie den Log-Tail im Fehlerfall direkt aus. Maßgeblich sind der nächste vollständige Linux- und macOS-Desktop-CI-Lauf. [Desktop-Läufe](https://github.com/SwapticXaos/Xensonar/actions/runs/49211108362)
7. **Linux-Desktop-Update, Startfolge & Lademandala-Entkopplung.** Gegen Kollisionen zwischen bereits laufender/ladender Installation und gleichzeitigem Desktop-Update wurden alle drei Schichten serialisiert: (a) `native/desktop/packaging/linux/install.sh` und `LinuxIntegration.cpp` teilen eine exklusive `flock`-Sperre (`~/.local/share/XenSonar/.update.lock`, `O_CLOEXEC`) mit PID-eindeutigen Staging-Dateien; `install.sh` wartet bis zu 15 s auf das geordnete Beenden laufender Instanzen (inkl. kurzer Abklingphase für WebKitGTK/PipeWire) und startet niemals eine zweite Instanz über eine noch schließende hinweg, und `WebAudioOutput::restartApp` wartet vor dem Neustart ebenfalls kurz auf eine aktive Update-Sperre; (b) `LinuxIntegration::offerIfUseful` und `markFilesWithIcon` lagern Dateivergleich, Kopie und Icon-Schreiben vom JUCE-Message-Thread auf Hintergrundthreads aus und werden von `Main.cpp`/`ShellComponent.cpp` erst nach Abschluss des Lademandalas (`__XenBoot.isBooting() === false`, `onBootSettled`) angestoßen statt blind bei 2,5 s; (c) `DESKTOP-PREWARM-01` in `desktop_bridge.js` wartet jetzt auf `window.__XenBoot.whenReady` und pausiert während aktiver Mandala-Boot-/Hold-Phasen, sodass der Lademandala-Zyklus ohne konkurrierende Eval- oder Update-Lasten abläuft (`tests/desktop_linux_parity.test.cjs`).

**Leseschlüssel** — N1 bezeichnet den technischen Audit, N2 die quantitative Bestandsaufnahme und N3 das Architekturmodell. Die Zahlen hinter N1–N3 sind Zeilen der jeweiligen eingefügten Texte. Quellpfade sind relativ zum Repository. `G/` steht für `native/graph/`, `D/` für `native/desktop/Source/`, `R/` für `native/desktop/Resources/`, `W/` für den Dateipräfix `src/post-oct/015d-xen-wave-`. Neue Dateien sind als Vorschlag gekennzeichnet.

- **Reproduziert** bedeutet ausgeführter Test oder isolierter Lauf der Originalfunktion.
- **Belegt** bezeichnet eine nachweisbare Eigenschaft im Code. Der konkrete Schaden kann noch offen sein.
- **Hypothese** braucht vor einer Korrektur einen Messwert oder Ablauf, der das behauptete Problem sichtbar macht.
- **Korrigiert** kennzeichnet eine veraltete, zu allgemeine oder durch die untersuchte Fassung widerlegte Aussage.

## Drei Entscheidungen, die mehrere Fehler zugleich erklären

Jede Optimierung hier hat dieselbe Vorfrage. Welche frühere Arbeit darf man für die nächste Handlung übernehmen? Für einen Audiopuffer, eine Handbewegung und eine Spektralspalte gelten unterschiedliche Antworten. Daraus folgen drei überprüfbare Entscheidungen, die eine spätere Implementierung unabhängig von ihrem konkreten Aufbau einhalten soll.

### 1 · Bei welcher Handlung werden die Samples einer Quelle festgelegt?

**Am Aufruf von `start()`**, auch wenn der geplante Klangbeginn in der Zukunft liegt. Bei einer erst danach zugewiesenen Quelle erfolgt die Übernahme im Setter. Ein bereits gestarteter Klang darf sich durch fremde Buffer-Edits nicht verändern. Der Convolver hat einen eigenen Übernahmezeitpunkt und bleibt separat.

Der entscheidende Zusammenhang fehlt im ersten Audit. `R/native_audio_shim.js:281–289` sendet bei Zuweisung einen Bindebefehl. `G/xg_buffer.cpp:36–50` speichert dabei den gegenwärtigen `shared_ptr`. `G/xg_node.h:147` tauscht bei erneutem Upload nur den Eintrag der Tabelle aus. Die alte Referenz des Nodes bleibt absichtlich gültig. Darum kann sogar ein perfekter Hash beim verzögerten Start weiterhin das falsche Ergebnis liefern.

| Reihenfolge | Verbindliches Ergebnis |
|---|---|
| A zuweisen → über gehaltene Kanalansicht editieren → starten | A spielt die Änderung, unabhängig vom Abstand in Millisekunden. |
| A für später starten → editieren → B starten | A spielt den alten, B den neuen Stand, selbst bei gleicher Buffer-ID. |
| A zuweisen → editieren → B starten → A starten | Beide spielen den neuen Stand, auch wenn A beim zweiten Vergleich keinen weiteren Upload braucht. |
| Start ohne Puffer → Puffer setzen | Einmalig binden, bisherigen Umgang mit Offset und Dauer gegen Chromium prüfen. |

**Erprobter Ansatz [P01](neon-reference/P01.patch).** Zuweisung zunächst in JS merken. Beim Start Inhalt einmal erwerben und genau eine Bindung vor dem Startbefehl senden. Bei spätem Setzen sofort binden. Bestehende native Shared-Pointer-Semantik bewahren. Pro Kontext exakter Wortvergleich mit begrenzten Kopien und schwachen Schlüsseln. Der frühere Test `desktop_live_latency.test.cjs:425–441` fordert die Zahl interner Aufrufe. Die Referenz prüft stattdessen Uploadzahl, Sample-Inhalt, wiederverwendete Kanalansicht und Befehlsfolge. [P00](neon-reference/P00.patch) führt beide aktuellen Forge-Ausgabezweige in einem Testkontext aus.

**Wichtigster offener Zielkonflikt.** Ein begrenzter Snapshot-Cache ermöglicht bei beliebig großen, frei veränderbaren JS-Arrays keine gleichzeitig exakte und konstante Änderungsprüfung. Ein Probelauf mit acht Starts desselben unveränderten 36-MiB-Monopuffers und zählendem Ersatztransport ergab 36 MiB angeforderte Nutzdaten auf Main, 576 MiB bei zweimaligem Prüfen ohne passende Vergleichskopie und 288 MiB bei einmaligem Erwerb im Versuch. Beim 4-MiB-Puffer blieben alle drei Varianten bei 4 MiB. Das sind angeforderte Bytezahlen, keine Netzwerk- oder Laufzeitmessung. Das versuchsweise Limit von 32 MiB ist keine Produktempfehlung.

**Noch zu lösen vor Integration.** Für kontrollierte Wave-Dokumente eine unveränderliche Revision einmal hochladen und wiederverwenden. Neue Revisionen nur aus abgeschlossenen Edits erzeugen. Das setzt voraus, dass keine veränderliche Außenansicht diese Zusage umgehen kann. Für fremde AudioBuffer mit beschreibbaren Kanalansichten die exakte Prüfung erhalten. Große über Budget liegende Puffer mit Wiedergabe testen und doppelte synchrone Übertragungen ausschließen. Ein bloßer Zeitfilter oder das Abfangen von `copyToChannel` erfasst keine schon herausgegebene Float32Array-Ansicht. Auch Kanalanzahl vor dem Start prüfen, weil der frühe Bindebefehl beim bisherigen C++-Node das Ausgangslayout setzt. Falls relevant, lediglich die Kanalmetadaten früh senden. Auf lange Sicht die asynchrone Vorbereitung aus P13 vor dem zeitkritischen Start verwenden.

### 2 · Welche Handbewegung darf eine andere ersetzen?

Die Einheit ist die einzelne Geste im jeweiligen Port. `src/audio/hold_resident.js:55–70,101–111` verwaltet bis zu 16 Sessions mit eigener ID. Mehrere Sessions können denselben Host und Port nutzen. Der reale Ablauf umfasst `HOLD_PLAN → HOLD_COMMIT → HOLD_ACTIVE → HOLD_TIMBRE` und schließlich `HOLD_STOP`. Der Sender stoppt mit der eigenen ID. Eine globale Generation für jeden Stop entwertet auch andere Tasten.

**Erprobter Ansatz [P01b](neon-reference/P01b.patch).** Ein Upload gleichzeitig, ein wartender letzter Wert je ID, mit stabiler Reihenfolge der wartenden IDs. Ende eines Uploads gibt immer dessen Arbeitsplatz frei. Separat entscheiden, ob die zugehörige Nachricht noch veröffentlicht werden darf. Ein alter Abschluss darf weder einen neueren Eintrag löschen noch den weiteren Ablauf unterbrechen.

| Ereignis | Wirkung auf aktive Arbeit | Wirkung auf wartende Arbeit |
|---|---|---|
| Neuere Revision derselben Geste | Begonnene Revision nach bisherigem Vertrag abschließen | Nur den letzten Wert dieser Geste behalten |
| Zweite Geste | Erste bleibt gültig | Zweite erhält eigenen Platz |
| Stop einer ID | Nur zugehöriges Ergebnis verwerfen | Nur diese ID entfernen |
| Abschluss nach Stop | Alten Wert unterdrücken, danach Warteschlange weiterbearbeiten | Bereits neu eingetroffene Geste ohne weiteren Pointer-Event bedienen |
| Port schließen | Nichts mehr veröffentlichen | Alle Einträge entfernen und keinen Folgeupload starten |

**Noch zu lösen vor Integration.** Die Versuchsqueue setzt gültige, begrenzte Session-IDs des echten Senders voraus. Im endgültigen Port Host-Epoche, bereits bestätigte Revision und aktive ID validieren. Eine verspätete alte Epoche darf keine neuere verdrängen. Ausstehende Nutzdaten an der Übergabe gegen spätere Mutation sichern. Gemeinsames Bytebudget und faire Behandlung mit `load` in P06b testen. Erfolgreich hochgeladene, später verworfene Blobs gezielt freigeben. `G/xg_node.h:185–224` begrenzt verwaiste Einträge auf 64 nach Anzahl. Die Anzahl begrenzt die Bytekosten nur indirekt. Bei einem Miss kann `takeBlob` außerdem noch den alten Mutex-Pfad erreichen. Weder eine neue pauschale Löschung des ältesten aktiven Blobs noch ein blockierendes Warten im Callback ist eine geeignete Lösung.

### 3 · Wann ist ein Spektralbild wirklich fertig?

Die endgültige Ansicht muss bei identischem PCM und identischem Ausschnitt unabhängig davon sein, ob der Nutzer dorthin gesprungen, gescrollt oder über Undo zurückgekehrt ist. Eine sofortige, verschobene Vorschau ist beim Ziehen wertvoll. Der Abschluss verlangt die tatsächlichen Fenster des Zielbilds. Der Test hierfür braucht keinen Screenshot. Er vergleicht direkt die Pegelbytes.

**Erprobter Ansatz [P01c](neon-reference/P01c.patch).** Für 64 Spalten über 8192 Frames liegt eine Spalte 128 Samples neben ihrer Nachbarin. Ein Schwenk um 128 Samples übernimmt 63 korrekte Spalten. Ein Schwenk um 32 Samples verschiebt jedes FFT-Fenster. Das Toleranzkriterium hat diese Verschiebung als exakt durchgewinkt. B0 macht den Unterschied sichtbar. Vor dem Hochsetzen von `done` muss der gerundete Mittelpunkt zum identischen Auswertefenster gehören. Die schnelle Vorschau bleibt bestehen.

**Folge für die Optimierung.** Die kleinste sichere Einheit der Wiederverwendung ist das FFT-Fenster, nicht die Bildschirmspalte. Beim vertikalen Zoom dürfen gemeinsame FFT-Leistungswerte wiederverwendet werden, sofern ein begrenzter Cache sie hält. Die Zeilen brauchen dennoch eine neue Zuordnung. Ohne gemessenen Vorteil keinen zusätzlichen Spektrencache einführen. Beim raschen Schwenken zuerst den letzten Zielausschnitt bedienen. Ein mehrmals überholter Zwischenstand braucht kein vollständiges Bild mehr.


## 1 · Testbasis und unverfälschte Audiodaten

### P00 · Die richtige Regression isolieren — N1 4–6, 194–200, N2 142–146, 190–196

**Korrigiert.** `git ls-files -s` liefert `100755` für `native/desktop/packaging/linux/install.sh` und `tools/run_tests.sh`. Der Linux-Paritätstest besteht. `npm test` startet den Bash-Runner. `.github/workflows/build-check.yml` führt ihn sowie Build-Synchronisation und separate Browserprüfungen aus. Weder ein neuer Runner noch ein Rechtewechsel löst den tatsächlichen Fehler.

**Reproduziert.** `tests/desktop_live_latency.test.cjs:1760` fordert den alten Ausdruck mit `F.getContext` und `M.drawImage(F,0,0)`. `src/rooms/lab.js:1554–1556`, Funktion `e4e`, verwendet jetzt `__forgeOverviewRaster` aus `src/forge/editor/01_display_and_canvas.js:45–85`. Die Anzeige zeichnet `cache.canvas` oder nutzt `cache.pixels`. Der bestehende Rastertest vergleicht bereits Teil- und Vollaufbau. Der fehlgeschlagene Ausdruck allein beweist keinen Bildfehler.

1. Im vorhandenen Harness `tests/forge_dirty_raster.test.cjs` die Übergabe an den Zielkontext prüfen. Falls nötig die beiden Ausgabezweige aus `e4e` in eine direkt ausführbare kleine Funktion neben `__forgeOverviewRaster` ziehen. Mit und ohne Offscreen-Kontext zeichnen. Bei unveränderter Version dürfen sich Overlay und Viewport bewegen, ohne den Raster neu zu berechnen. Bei LUT-, Größen-, Ebenen- oder Versionswechsel muss das Ergebnis dem frischen Vollbild entsprechen.
2. Nur die veraltete Assertion auf den aktuellen Integrationspunkt umstellen, alle übrigen Prüfungen behalten. Beide Desktop-Tests explizit ausführen. Nach stabilem Lauf in `tests/GREEN_NODE_TESTS.txt` übernehmen, sofern ohne GUI und in der CI-Umgebung lauffähig. Die Datei enthält derzeit keinen der beiden.
3. Separat den Runner absichern. `tools/run_tests.sh` nutzt `set -u` und eine `&&`-Kette für die Vorbereitung. Bei gescheitertem Plain-Build explizit mit Fehler beenden, bevor alte Standalone-Daten getestet werden. Eindeutige temporäre Logdatei mit Aufräumen statt gemeinsamem `/tmp/xen_test_out.txt`. Negativtest im isolierten Checkout mit absichtlich fehlschlagender Vorbereitung.

**Abnahme** — Befehle B1 und B2 unten, außerdem bewusste Mutation im Testdouble, bei der ein fehlender Canvas- oder Pixelzweig den Test tatsächlich rot macht. Den Anwendungscode nicht zurück auf den alten Ausdruck drehen.

### P01 · Ein geänderter AudioBuffer muss erneut übertragen werden — N1 70–74, N3 32–40

**Reproduziert.** `R/native_audio_shim.js:552–561,1168–1185`. `bufferSignature` prüft bei 4096 Frames nur jeden 64. Wert und rundet. `_bufferId` liefert bei gleicher Signatur direkt die alte ID. Mit den Originalmethoden, einer Upload-Attrappe und einem Mono-Puffer bei 48 kHz wurden nacheinander die Samples 0, 1, 64 auf 1 gesetzt. Kumulierte Uploads **1, 1, 2**, erforderlich **1, 2, 3**. B0 bestätigt den Fehler bis zur Float32-Ausgabe des nativen Graphen. Ein physischer Hörtest am Gerät steht aus.

1. Neuer Test `tests/native_buffer_identity.test.cjs`. Echten Shim mit Fake-Transport laden, beim Upload die Daten kopieren. Rohdaten über lange gehaltene `getChannelData`-Ansicht und über `copyToChannel` ändern. Position 1, letztes Sample, rechter Kanal, Änderung kleiner als 10⁻⁶, gleicher Inhalt, zwei Kontexte, Fehler und Wiederholung prüfen. Beim Bezug eines zweiten Source-Nodes muss dieser die neue Version erhalten. Ein bereits spielender Node behält seine erworbenen Daten.
2. `bufferIds` als WeakMap behalten. Für frei veränderliche Puffer alle Kanäle bitgenau gegen den zuletzt an den Transport übergebenen Stand vergleichen, z. B. als `Uint32Array`-Sichten mit korrektem Byteoffset. Bei fehlender Kopie konservativ hochladen. Begrenze Zusatzspeicher mit einem pro Kontext geführten Bytebudget für Vergleichsdaten, das keine AudioBuffer stark hält. Bei Verdrängung nur die Vergleichskopie verwerfen. Ein Revisionszähler genügt erst bei nachweislich kontrollierten Schreibwegen. Ein weiterer Stichprobenhash genügt nicht.
3. `_flush()` vor Upload erhalten. In `R/native_audio_transport.js:83–106` ist HTTP 200 eine Quittung, der JSON-Ersatzpfad über `send` bestätigt nur die lokale Übergabe. In P01 Vergleichsstand erst nach erfolgreicher lokaler Übergabe setzen, bei synchronem Fehler invalidieren und keine Folgeoperation mit veralteten Daten zulassen. Empfangsbestätigung und asynchrone Fehlerbehandlung folgen in P13. Über `G/xg_engine.cpp` und `G/xg_graph.cpp` die Bindung an schon laufende Quellen testen. Die Prüfung B0 bestätigt getrennte alte und neue Daten bei gleicher ID. Vorhandenes Modell beibehalten, keinen neuen ID-Raum pro Edit schaffen.
4. Bei großen unveränderten Dateien Vergleichskosten, Kopierbytes und Uploadzahl messen. Die sichere langsame Rückfalloption ist erneutes Übertragen bei unsicherer Identität. Keine Transportparallelisierung in diesem Patch.

**Abnahme** — Der obige Test liefert 1, 2, 3. Ein vierter unveränderter Zugriff mit vorhandener Vergleichskopie bleibt bei 3. Offline-Ausgabe der beiden Quellen gegen vor und nach der Änderung eingefrorene PCM-Daten prüfen. B1, B3 und Linux-Selbsttest.

### P01b · Erster Klangwechsel nach erneutem Hold — N1 76, weiterverfolgt

**Reproduziert im Originalport mit kontrollierter Upload-Reihenfolge.** Der Sender in `src/audio/hold_modulation.js:61` überträgt Timbre mit ID, Epoche, Revision und PCM. In `R/native_audio_shim.js:741–768,827–841` kann eine neue Revision liegen bleiben. B0 beginnt Upload A, sendet HOLD_STOP für ID 1 sowie HOLD_PLAN und HOLD_COMMIT für ID 2, stellt B ein und schließt erst danach A ab. Der Abschluss setzt `_holdUploadInFlight=false`, kehrt wegen alter Generation zurück und startet B nie. Beobachtet wurden Stop, Plan und Commit. Für die neue ID wurde kein Timbre gesendet. Eine weitere Bewegung kann diesen Zustand verdecken.

1. Neuer Test `tests/native_hold_order.test.cjs` mit steuerbaren Promises. Nach Abschluss von A muss genau ein Upload für B begonnen haben. Nach dessen Abschluss wird B genau einmal gesendet und die ausstehende Revision ist leer. Ein altes A darf niemals ankommen. Ohne weitere Bewegung prüfen.
2. Aktiven Upload und wartenden Eintrag mit Generation kennzeichnen. Beim Abschluss des aktiven Uploads unabhängig von seiner Gültigkeit die Verarbeitung des nächsten noch gültigen Eintrags anstoßen. Nur die Veröffentlichung des veralteten Ergebnisses unterdrücken. Wartenden Eintrag vor dessen Start entnehmen. Die Invalidierung auf die betroffene Geste beschränken. Globales Clear, Dispose und Close sperren alle noch offenen Ergebnisse. Bei Erfolg und Fehler denselben Abschlussweg verwenden.
3. B und C derselben Stimme dürfen sich bis zum Start ersetzen. B0 belegt, dass ein einzelner Warteplatz für verschiedene IDs zu grob ist. Epochenwechsel zusätzlich mit echten Host-Wechseln testen. Keine Nachricht nach Close, kein Wiederanlauf nach reinem Stop. Den generellen Umbau der Port-Reihenfolge in P06b belassen.

### P01c · Spektralbild nach Pan muss zum direkten Aufruf passen — neue Vertiefung zu N1 140

**Reproduziert.** `W/spectral-w01.js:252–295,354–358,501ff.` benutzt `tol = max(0.55 * eStep, 64)` und bis zu zwei Prozent Maßstabsabweichung. Ein annähernd passender Mittelpunkt reicht für `exact[x]=1`. Sind alle Spalten übernommen, wird die Ansicht als fertig markiert. `requestWork` überspringt dann jede Verfeinerung, auch auf dem Desktop. Deshalb P01c vor einer Beschleunigung der Restspalten in P08 ausführen.

1. `columnCentre(e,x) = Math.round(e.start + (x + .5) / e.width * e.span) - (e.off || 0)`. Genau dieselbe Operation für Berechnung, gepacktes Format und Übernahme. JS und C++ verwenden bei nichtnegativen Koordinaten dieselbe Rundungsrichtung. Keine algebraische Umformung, welche die letzte Stelle vor dem Runden verändern kann.
2. Exakt nur bei identischem PCM-Zustand, Sample-Rate, Kanalordnung, FFT-/Fensterparametern, Zeilenabbildung und ganzzahligem Mittelpunkt. Nahe Treffer sofort als Vorschau zeigen und in `exact` offen lassen. Auch eine Näherung im Frequenzschlüssel `toFixed(5)` kann zwei Ansichten vermischen. Im Pilot echte Grenzen verwenden oder die Grenzen vor Schlüsselbildung **und** Berechnung identisch quantisieren.
3. B0 enthält einen positiven und einen negativen Kontrollfall. Bei einer ganzen Spalte müssen 63 von 64 exakt bleiben. Bei einer Viertelspalte darf keine der 64 falschen Spalten endgültig sein. Beide fertigen Bilder stimmen Byte für Byte mit einer unabhängigen Neuberechnung überein. Für die Übernahme Tests mit Stereo, vertikalem Zoom, negativer Pan-Richtung, Clip-Rändern, Dirty-Intervall und Undo ergänzen.
4. Bei kontinuierlichem Schwenken das letzte Bild direkt verschieben und die neueste Zielansicht verfeinern. Für identische Fenster ist ein Index nach ganzzahligem Mittelpunkt möglich. Zulässige Mehrarbeit prüfen, denn bei nicht ausgerichteten Ansichten fällt jetzt mehr echte Analyse an. Ziel ist eine schnelle vorläufige Anzeige mit garantiert korrektem Endbild.

### P02 · Eingangsgrenzen vor Speicherreservierungen prüfen — N1 52–64

Vier kleine Commits mit gemeinsamen Negativtests in `G/tests/offline_kernels.cpp`. Für jeden Kern Parser und direkt aufrufbare Berechnung separat testen. Bestehende Fehlerrückgaben verwenden. Ein HTTP-Grenzwert schützt keine direkten Aufrufer.

| Kern und Befund | Änderung | Abnahmetest |
|---|---|---|
| **Belegt** `G/xg_spectrogram.cpp:195–233,272–294`, `parseSpectrogramPayload` und `computeSpectrogramNative` | Nach Prüfung auf 1–2 Kanäle `laneH >= 1 && laneH <= height / channels`. Die aktuelle vorzeichenlose Multiplikation kann überlaufen. Breite 1–8192, Höhe 1–4096, FFT-Zweierpotenz 1024–8192, endliche Rate und gültige PCM-Größen auch vor direktem Rechnen prüfen. Produkte vor Allokation verbreitern. | Mono, ungerades Stereo mit einer Restzeile, zu große Lane, extreme Feldwerte, abgeschnittenes Packed- und Slice-Format. Fehler vor Planaufbau. Ein tatsächlicher Speicherüberschreiber wurde nicht nachgewiesen. |
| **Belegt** `G/xg_morph.cpp:176,1575–1604,1665ff.` | `int64_t(b) - int64_t(a)` vor jeder Differenz. In `makeLayout` auch Polsterung, Ursprung, Framezahl und Endindex breit prüfen, erst danach eingrenzen. Zulässige negative Startpunkte mit Zero-Padding erhalten. | Ungültige Reihenfolge und nicht darstellbare Intervalle verwerfen, links und rechts gepolsterte Referenz bleibt identisch. |
| **Belegt am direkten Eingang** `G/xg_stretch.cpp:279,285,983–1016` | `stretchHybrid` prüft gleich lange Kanäle, endliche positive Rate, Sensitivität und Faktoren. Gerundete Ausgabelänge und Zwischenlängen aus `L*time` und `L*q` vor Integer-Konvertierung auf Darstellbarkeit und Speicherbudget prüfen. `D/Main.cpp:531–567` begrenzt bereits Zeit auf 0,125–8 und Pitch auf 0,25–4 und setzt keine fremde Sensitivität. NaN explizit abweisen. | Null, NaN, ungleiche Kanäle, Grenzlängen über reine Größenfunktion ohne Riesenallokation, Transienten an/aus, Abbruch während Verarbeitung. |
| **Belegt am direkten Eingang** `G/xg_timbre.cpp:575–596,607–651` | Vor Energievergleich und `selectEvent` für jeden Kanal Start und Länge prüfen, anschließend `start <= size && length <= size-start`. Der Parser legt bereits `start+length` Samples an. Das begrenzte Ende der Energieschleife schützt den folgenden Aufruf allein nicht. | Zu kurzer zweiter Kanal, negativer Start, exakt letztes erlaubtes Sample, unveränderte Auswahl des lauteren Kanals. |

**Abnahme** — B3 und getrennte ASan/UBSan-Konfiguration des Graphen. Keine zusätzliche Allokation für ungültige Fälle. Gültige bestehende Referenzdaten bleiben gleich. Für Speicherbudgets erst Peak je Stufe bestimmen, dann einen dokumentierten Grenzwert ergänzen.

### P03 · Resampler bei Gerätewechseln und knapper FIFO — N1 44–50, 58

**Teilweise belegt.** `D/NativeAudioHost.cpp:206–214` teilt die Kontextrate durch die Geräterate. `D/NativeResampler.h:15–70` benutzt bereits die begrenzte JUCE-Variante. Eine endliche positive Ratio wird am Eingang nicht erzwungen. `D/WebStreamProcessor.cpp:82,127–162` prüft FIFO-Füllung und Scratch-Kapazität mit Reserve. Die Vierargumentvariante und nur der letzte Verbrauchswert rechtfertigen Härtung. Ein tatsächlicher Überleser oder ein gleichzeitiges `prepareToPlay` ist damit nicht bewiesen.

- Vor Division und vor `ceil` bzw. Cast ungültige Rate, Ratio oder Blocklänge behandeln. Bei ungültigem Verhältnis definierte Stille ohne Engine-Fortschritt. Beide Kanalverbräuche auf Gleichheit und Bereich prüfen. Bei Abweichung kontrolliert neu primen, Diagnose hochzählen, keine negative Restlänge. Ein `memmove` der Länge null ist für sich kein Fehlerbeleg.
- Für den Webstream die begrenzte JUCE-Überladung mit tatsächlich zusammenhängend kopiertem Vorrat verwenden. Restphase nach abruptem Ratio-Wechsel berücksichtigen. Bei zu großem Block abschnittsweise arbeiten oder definiert underrunnen. Lebenszyklus von `prepareToPlay` im Host protokollieren, keinen wartenden Mutex im Callback einführen.
- `native/desktop/tests/native_resampler.cpp` erweitern. Separaten Webstream-Test in `native/desktop/CMakeLists.txt` registrieren. Impuls und Stereo-Chirp über Ringgrenze, 1/127/128/129/2048/4096 Frames, 44,1/48/96/192 kHz, Wechsel auf 1 mit Restdaten, FIFO leer, Null/NaN/Inf. Abnahme über B3, korrekte Kanalphase und lückenlose Zahl konsumierter Frames für zulässige Fälle.

## 2 · Abbruch und zeitliche Reihenfolge

### P04 · Server in zwei Phasen beenden — N1 24–32, 172

**Belegt mit Einschränkung.** `D/LocalServer.cpp:28–36` setzt `shuttingDown` bereits vor Listener-Stopp und `removeAllJobs(true,3000)`. `D/Main.cpp:425–521` prüft bei Save/Buffer den Shutdown in Warteintervallen. Drei Sekunden sind eine Frist, kein nachgewiesener Deadlock. Trotzdem bleiben unbeachtete Stop-Ergebnisse, asynchrone Rückrufe mit rohen Zeigern, der Abbruch des Save-Wartens ohne gesichert veröffentlichtes Resultat sowie die Zerstörungsreihenfolge in `D/LocalServer.h:55–60`. Ein später deklarierter Shutdown-Zustand kann vor den Workern zerstört werden.

1. Neuer Test `native/desktop/tests/server_lifetime.cpp`, CTest-Ziel ergänzen. Injizierbaren Dispatcher vor Ausführung, im Dialog und nach dem Schreiben des Ergebnisses anhalten. Fälle für abgewiesenes `callAsync`, Sessionwechsel, Upload und doppelte Beendigung. Das Ergebnis darf nur einmal veröffentlicht werden.
2. Gemeinsamen Request-Zustand mit Zuständen `pending → completed | cancelled` verwenden. Ergebnis und Abschluss unter derselben Synchronisierung veröffentlichen, dann signalisieren. Verlierer schreibt nichts mehr. Kein Lesen von Ergebnisfeldern nach bloßem Timeout. Speicher und Temporärdatei bis zum letzten Nutzer halten. Vor spätem Callback ein unabhängiges Lebensdauertoken prüfen, UI nur über sicheren Komponentenverweis.
3. Vor dem letzten `quit`, solange der Message-Loop läuft, neue Requests sperren, Listener schließen, Warteobjekte abbrechen und Jobs auslaufen lassen. Worker dürfen zum Beenden keinen UI-Callback benötigen. Stop-Ergebnisse prüfen. Erst nach Freigabe der Jobs Browser, Rack, Server und Engine in `D/Main.cpp:952ff.` abbauen. Einen blockierten Fremdaufruf separat melden. Timeout verleiht kein Recht, benutzte Objekte zu löschen.
4. `req.body` wird in `Main.cpp:492` kopiert, um die Laufzeit des Jobs zu überbrücken. Erst mit sicherem Request-Besitz per Move oder geteilter unveränderlicher Nutzlast ersetzen. HTTP-Worker dürfen niemals als zusätzlicher Producer in die bestehende SPSC-Queue schreiben.

**Abnahme** — 100 deterministische Start-/Abbruchzyklen mit Fake-Dispatcher, danach Linux-Selbsttest während Save, Buffer und laufendem DSP. Kein Zugriff nach Shutdown, kein doppeltes Ergebnis, kein Ablauf der 3-s-Frist bei abbrechbaren Testjobs. ThreadSanitizer getrennt von ASan ausführen.

### P05 · Plug-in-Instanz, Slot und Kanalzahl sauber zuordnen — N1 34–42

**Belegt.** `D/AudioEngine.cpp:221–256,919–935` meldet Rack-Änderungen vor dem Completion-Callback. `restoreState` darf den Erfolg nicht über `slots.back()` zuordnen. Rückrufe können nach Austausch des Slots oder Ende der Engine eintreffen.

- **P05a** — Stabile Slot-UID aus `addPlugin` an private Completion durchreichen, danach Slot erneut per UID auflösen. Bei fehlendem Slot, abgelaufener Engine oder überholter Restore-Generation sauber abschließen. Reentranztest fügt im Rack-Callback einen zweiten Slot ein oder entfernt den ersten. Nur der richtige erhält den gespeicherten Zustand.
- **P05b** — `renderWavePluginOffline` in `D/AudioEngine.cpp:1231–1358` benutzt bereits ein manuell zurückgesetztes Event, Cancellation vor Veröffentlichung und einen Zerstörungshelfer. Spätes Ende und abgelehntes Dispatch bleiben zu testen. Message-Thread besitzt Instanz von Erzeugung bis Freigabe, DSP-Worker leiht sie ausschließlich während Verarbeitung. Rückgabe durch genau eine Abschlussmeldung an den noch laufenden Dispatcher aus P04. Abbruch vor, während und nach `prepareToPlay`, beim Rendern und bei verspäteter Rückgabe testen. `releaseResources` für vorbereitete Instanz und Destruktor je einmal auf dem vorgesehenen Thread nachweisen. Keine letzte Freigabe auf einem zufälligen Worker.
- **P05c** — `AudioEngine.cpp:1379–1413` reserviert mindestens zwei Kanäle. Der behauptete Mono-Schreibüberlauf folgt daraus nicht. Tatsächliches Hauptbuslayout nach Aushandlung verwenden, Zusatzbusse definiert stummschalten. Mono-Eingang durch dokumentierten Downmix, Mono-Ausgang auf beide Zielkanäle, Stereo unverändert. Nur unterstützte Layouts akzeptieren. Fake-Prozessoren 1→1, 1→2, 2→1, 2→2, Sidechain, Tail und Latenz prüfen. `outLen` und `totalRun` in 64 Bit plus Bytebudget vor Cast prüfen. `Main.cpp:875–924` und HTTP-Limit begrenzen reale Eingaben bereits erheblich. Ein 32-Bit-Überlauf in einem zulässigen HTTP-Job ist nicht belegt.

### P06 · Automation, Port-Nachrichten und Dekodierung trennen — N1 66–76

**P06a · Automation.** `R/native_audio_shim.js:70–96` kehrt bei `target` vor dem nächsten Ereignis mit der Exponentialkurve zurück. Ein Austausch nur von `pt = next.time` erreicht diesen Zweig nicht. `G/xg_param.cpp:420–440` ersetzt ein Target vor einer Rampe am aktuellen Renderzeitpunkt. Mit einer konstanten Eins durch Gain in Chromium OfflineAudioContext Referenzen erzeugen. Target vor zukünftiger Rampe und bereits laufendes Target bei nachträglich gesetzter Rampe getrennt prüfen. Linear und exponentiell, Zeitpunkt null, gleiche Zeit, Ende ±1 Sample, `cancelAndHoldAtTime` und Pruning. Die Startzeit und den bis dahin erreichten Wert der Rampe im Shim explizit abbilden. Erst den Shim korrigieren, C++ nur bei eigener belegter Abweichung. Differenzen in Samples und Amplitude ausweisen, keine alleinige Prüfung des Endwerts.

**P06b · Nachrichten.** `R/native_audio_shim.js:734–863` verzweigt für `HOLD_TIMBRE` vor `_asyncPortInFlight`. Ein später eingehendes Timbre kann einen noch ladenden Vorgänger überholen. Fake-Transport mit manuell auflösbaren Promises bauen. Sequenzen `load → HOLD_PLAN → HOLD_COMMIT → TIMBRE A → TIMBRE B → HOLD_STOP`, `load → TIMBRE → dispose`, `CLEAR`, fehlgeschlagener Blob und Port-Schließung prüfen. Gemeinsame Port-Reihenfolge mit laufender Nummer verwenden. Nur austauschbare Timbres derselben ID und Generation ohne dazwischenliegenden relevanten Steuerbefehl zusammenfassen. Stop entwertet die betroffene Geste. Ein neuer Host, Clear und Dispose entwerten die jeweils zugehörigen alten Ergebnisse sofort. Bestehende Zusammenfassung von RFL-Zuständen erhalten. Kein veralteter Klang nach Stop, kein liegengebliebener Blob, kein Warten auf bereits verworfene Daten.

**P06c · Sample-Rate-Konvertierung.** `R/native_audio_shim.js:1350–1384` verwendet kubische Interpolation ohne expliziten vorgeschalteten Tiefpass. Erst verifizieren, welcher Decoder tatsächlich die Quellrate liefert. Sinus 1 kHz und 30 kHz bei 96→48 kHz, Sweep 192→44,1 und Impuls messen. Bei belegter Faltung den Downsampling-Zweig durch begrenzten, normierten Tiefpass-Resampler ersetzen. Länge und Randbehandlung dokumentieren. Vorschlag für die Freigabe bei 96→48 kHz sind mindestens 60 dB Dämpfung des 18-kHz-Alias gegenüber dem eingespeisten Ton und unter 0,1 dB Änderung bei 1 kHz. Gleiche Rate ohne Filter, keine doppelte Konvertierung. Rechenzeit für lange Dateien messen.

## 3 · Flüssigkeit der Bedienung und Echtzeit

### P07 · Zuerst unterscheiden, was tatsächlich hängt — N1 12, 94–110, 190–192

**Belegt.** `D/NativeAudioHost.cpp:441–451` erhöht `eventCount`, setzt `eventBytes` zurück, erhöht es aber nirgends. `eventBytesPerSec` kann so keinen Durchsatz zeigen. `D/ShellComponent.cpp:21–23` übergibt eine JUCE-Variante. Definiere die Messgröße als UTF-8-Bytes des Nutzdaten-JSON vor WebView-Verpackung. Falls keine bestehende Serialisierung zugänglich ist, nur im Diagnosemodus einmal pro gesendetem Batch messen. Außerhalb der Diagnose als nicht erhoben markieren. Test mit Nicht-ASCII, leerem Intervall, gesammelten Low-Priority-Ereignissen und Fensterwechsel.

**Hypothese.** Die Ursache der berichteten 42–130 ms ist noch offen. `D/NativeAudioHost.cpp:255–347` liefert schon Wall- und optional Thread-CPU-Zeit. Diese Messstelle erfasst weder die komplette JUCE-Plug-in-Kette noch die Display-Latenz. Aufbau in `docs/PERFORMANCE_BROWSER_LINUX_2026-12-12.md` fortführen.

1. Im Diagnosebuild nur vorreservierte Zähler oder Trace-Ringe benutzen. Pro Block Block-ID, Frames, Rate, Budget, Wall/CPU, Queue-Tiefe, Zahl Module, Konstruktionen, Port-Bytes und Rückstände bei Freigaben. Kein Log, keine JSON-Erzeugung und keine Uhrensynchronisierung über IPC im Audiocallback. Überlauf der Diagnose separat zählen.
2. Auf UI-Seite bei synthetischen Gesten relative Zeiten von Event, Berechnungsbeginn/-ende, Raster, Upload und folgendem rAF festhalten. Forge `dispatchMs`, `waitToRafMs` und 50-ms-Timer getrennt auswerten. Kaltstart, erster Ton, laufende Wiedergabe und Malen als getrennte Phasen.
3. A/B in wechselnder Reihenfolge bei identischem Projekt, Zoom, DPR, Rastergröße, Backend und Blockgröße. Mindestens drei Runden je Variante, erste kalte Runde getrennt, für eine belastbare Verteilung mehr Runden. Median, p95, Maximalwert, Anzahl über 50/100/1000 ms, CPU- und reine Wall-Überschreitungen sowie Peak-RSS dokumentieren. Ausschließlich unter gleichen Bedingungen vergleichen.

**Historischer Hinweis.** Im vorherigen Linux-CPU-Lauf auf Xvfb bei 1528×928, DPR 1 und Canvas 991×500 lag ein 30-Frame-Abschnitt nach der Rasteränderung bei 95,8 ms Median und 1553,44 ms p95. Das begründet die Untersuchung der Ausreißer. Vier synthetische Moves pro Frame und CPU-Rendering erlauben keine Aussage zur physischen Mauslatenz oder zur GPU. B4 vor jeder neuen Optimierung frisch erheben.

### P08 · Wave-Spektrogramm, Abbruch und Werkzeugzeiger — N1 88–90, 116–118, 136–142

- **P08a · Zustandsübernahme.** `W/spectral-w01.js:171–221` kopiert in `adoptState` mit `...pe` auch `nativeFailed` und `nativeCancelled`. `seedFrom` baut hingegen ein neues Objekt. Nur persistente Daten kopieren oder Flags und alle Request-Handles explizit zurücksetzen. Exakte Spalten und fertiges Raster behalten. `removeOwner:578` kennt Queue, aktive Requests und State-Cache, aber nicht jeden ruhenden WeakMap-Eintrag. Mit abgemeldetem Owner und wieder aktiviertem Asset testen. Bei belegtem Rückruf Registration mit explizitem Unsubscribe pro Owner führen, ohne alle Assets stark zu referenzieren.
- **P08b · Wenig Restarbeit.** `reuseFromMap:258`, `buildNativeSpecPayload:376`, `wantsNative:428`. 1140 von 1200 exakten Spalten lassen 60 übrig. Ab 48 fehlenden Spalten kann trotzdem die volle Breite nativ berechnet werden. Zuerst die Kosten aus Restspalten, Kanälen, FFT, Payload und Warteschlange erfassen. Bei wenigen fehlenden Spalten vorhandene zeitlich begrenzte JS-Fortsetzung gegen vollen nativen Request vergleichen. Nur bei Gewinn umschalten. Keine Neuinterpolation exakter Spalten. Einen Teilbereichs-RPC erst bei belegtem Bedarf mit Originalkoordinaten und Fensterüberhang versionieren.
- **P08c · Abbrechen.** Alle Pfade für Ersetzen, Verdrängen und `retire` auf einen idempotenten Abbruch führen. Pro Request eigener `AbortController`, alte Antwort nur bei identischem Eintrag und Generation übernehmen. `finally` entfernt genau diesen Request aus `nativeActive`. Absichtlicher Abbruch darf keinen JS-Wiederanlauf erzeugen. Zwei aktive Requests sind bereits das JS-Limit. Fetch-Abbruch stoppt C++ nicht zwingend. Für echten Serverabbruch nach P04 eine sitzungsgebundene Job-ID und kooperative Prüfung in `D/Main.cpp` und `G/xg_spectrogram.cpp` anschließen. Bis dahin separat die noch laufenden nativen Jobs zählen. Kein unbegrenzter Neuversand bei schnellem Pan.
- **P08d · Cursor.** `W/spaint-w01.js:6031–6128` aktualisiert auch bei aktivem Hardwarecursor Spiegel und Hz-Position. Der Text und die Clip-Geometrie werden bereits gecacht. Den primären Cursor und die Aufnahme aller Pinselkoordinaten synchron lassen. Nur redundante sekundäre DOM-Schreibvorgänge bündeln, letzten Stand spätestens im nächsten sichtbaren Frame ausgeben. Bei Leave, Lanewechsel, Zoom, Werkzeugwechsel und Dispose ausstehende Aktualisierung entwerten. Beide Stereo-Lanes, Randclip, große Pinsel, Scratch und Linse prüfen. Falls Bündelung den Spiegel um einen zusätzlichen Frame verzögert, nur identische Transformationen überspringen.

**Abnahme** — `tests/spectral_native_queue.test.cjs` und `tests/spectral_cursor_perf.test.cjs` erweitern. Verspätete Antwort, Fehler→Adoption, schneller Pan, Widerruf während Pause und Reaktivierung. Endbild gegen frischen Vollaufbau prüfen. Bei gepacktem Stereo, 2000×4096, sind 65.536.000 PCM-Bytes plus 64 Headerbytes rechnerisch möglich. Die Zahl der gleichzeitigen Kopien und reale RAM-Spitze separat messen.

### P09 · Forge ohne doppelte Arbeit — N1 126–132, 144–146

1. **Doppelhash belegt.** `src/app/forge/05_forge_state_and_analysis.js:33–35`. `PR` baut `t = rh(e.spectralData)`. `sNe → iNe` erzeugt bei passender Vorgängerdimension denselben Snapshot erneut. `sNe` den Snapshot als Feld mitgeben, `iNe` direkt die zwei Snapshot-Strukturen vergleichen lassen. Gleiche Dimensionsprüfung, `changedColumns`, `x0/x1`, Zeitgrenzen und Guide-Erweiterung erhalten. `src/app/forge/07_preview_cache_and_controls.js:2,56` auf zusätzliche unabhängige Cache-Treffer prüfen. Ein Hash pro Planung, kein globaler Cache nach Objektidentität bei veränderlichem Raster.
2. **Test** — Neuer `tests/forge_snapshot_plan.test.cjs` mit Zähler um echte `rh`-Funktion. 2048×512, kein Vorgänger, dimensionsfremd, unverändert, nur Grain, erste/letzte Spalte, breiter Strich, Undo/Redo. Der bisherige Plan und die Ausgabe müssen übereinstimmen. Diese Aufrufe liegen in der Vorschauplanung. Eine Ausführung für jedes Pointer-Event ist nicht nachgewiesen.
3. **Vorschau** — `src/rooms/lab.js:361–394`, `drawGaia` erstellt Bild und Spalten-Map neu. Bei belegter Last höchstens eine Vorschau pro Frame. Hintergrund nach Rasterrevision, Dimensionen, Fokus und tatsächlich verwendeten Skalierungsparametern invalidieren. Kurven separat zeichnen. Letzte Parameterversion vor Abschluss sicherstellen. `__ForgeVoicesRuntime.run:265` pollt eine prüfende Funktion alle 20 ms. Erst bei verfügbarem `AbortSignal` auf Ereignis umstellen, Fallback für reine Callback-Aufrufer behalten, Listener und Timer in allen Abschlusswegen entfernen.
4. **Viewport** — `YDe:26–28` fragt nur bei bestimmten Zoom-/Offset-Updates das Canvas ab. Breite über Mount/Resize und aktiven Canvas-Ref übergeben, Fallback bei noch nicht montiertem Canvas behalten. DPR-Wechsel, Raumwechsel und Offset an beiden Rändern prüfen. Bestehende Dirty-Region aus P00 bewahren.

**Abnahme** — B4, Raster- und Snapshot-Tests. Anzahl Strichpunkte, Undo-Schritte, Klang, Zoom und fertiges Bild identisch. Bei stabiler CPU-Zeit aber anhaltendem rAF-Stau Compositor und WebKit separat untersuchen, bevor die Pinselauflösung verändert wird.

### P10 · Bridge-Ressourcen und Interaktionskosten — N1 78–86, 112–114, 120–124

- `R/desktop_bridge.js:413–460,535` hält neben einer WeakMap ein starkes `allTaps`. Legacy-Tap bei endgültigem Context-Ende aus Set und Map lösen und Ports schließen. Suspend/Resume und Routenwechsel müssen weiter funktionieren. `:478–486` installiert je MIDI-Anfrage einen weiteren Listener. Ein natives Abonnement mit kontrollierter Verteilung und stabilen Port-IDs einführen. Mehrere aktive Clients dürfen ein MIDI-Ereignis je einmal erhalten. Keine gemeinsame veränderliche `onmidimessage`-Eigenschaft zwischen unabhängigen Clients.
- `R/native_audio_shim.js:935–1030,1302–1314`. Source hat bereits Aufräumen bei Disconnect mit beendeten Tracks. Destination hält nach `stream` eine aktive Referenz. Expliziten Beendigungsweg für Recorder und letzten Track ergänzen, `active=0` senden, Player trennen, Wake-Listener entfernen und späte Ready-Callbacks sperren. `track.stop()` löst nicht automatisch `ended` aus. `close()` über dasselbe laufende Promise idempotent machen. Stille Aufnahme und kurzzeitiges Disconnect dürfen einen weiter benötigten Stream nicht beenden.
- `desktop_bridge.js:300–315` mit unmittelbar widerrufener Blob-URL testen. Erst bei Ausfall Blob-Referenz vor asynchronem Speichern sichern. `:681–701` prüft jedes eingefangene `pointerenter` und `focusin`. Prefetch nach allen geladenen Zielen abmelden oder an Navigation delegieren. Tastaturfokus und dynamisch gemountete Räume erhalten.
- **Abnahme** — je 50 Öffnen/Schließen-, MIDI- und Recorder-Zyklen. Aktive Taps, ausstehende Timer und PCM-Nachrichten fallen nach Freigabe auf Ausgangswerte zurück. Browser, native Engine und Legacy-Route getrennt prüfen. Für den Tap ergeben 256 Frames bei 48 kHz theoretisch 187,5 Nachrichten/s. Erst bei gemessener Last P13 anwenden.

### P11 · Worklet-Start und Freigabe — N1 18–22, 94–100, 174

**Ablauf.** `src/runtime/instrument/03_selection_and_recording_tools.js:305` wartet beim Einschalten unter anderem auf `tee(i)`. `02_observation_and_sample_storage.js:186–210` im gleichen Verzeichnis erzeugt eine optionale Blob-Probe mit `process() → true` und zeitversetztem Trennen. `R/native_audio_shim.js:669–720` überspringt die Modulauswertung nur unter bestimmten Bedingungen für vollständig native Module. Die Probe gehört nicht zu den 13 Namen. Je nach Transport und Worklet-Unterstützung folgt Ablehnung oder `module`. `G/xg_engine.cpp:646` kann dann den ScriptHost initialisieren. `G/xg_worklet.cpp:52–87,136` konstruiert Prozessoren beim ersten Rendern, auch native.

1. **P11a** — Mit P07 zählen, ob die Probe im realen Power-Pfad überhaupt `Op::Module` erreicht. A/B mit ausschließlich dieser Probe deaktiviert. Wenn bestätigt, nur im verifizierten nativen Live-Kontext die optionale Blob-Probe als übersprungen ausweisen. Browser-Probe nach Bereitschaft begrenzen, `file:`-Verhalten und reale Geräte-, Sample- sowie Bus-Vorbereitung beibehalten. Kein künstlicher Eintrag in der nativen Prozessorliste. Bestehende Fehlermeldung für unbekannte Benutzer-Worklets erhalten.
2. **P11b** — `G/xg_engine.cpp:194–218,370` zu einer validierten Worklet-Beschreibung zusammenführen. `spec` einmal vor Veröffentlichung auswerten. Pro nativer Factory in `G/xg_native_worklets.cpp:4787ff.` klären, was nur Optionen benötigt und was auf `ctx`, Blob-Lebensdauer, Frame oder Knoten-ID zugreift. Nur unabhängige Tabellen und Speicher außerhalb des Audiothreads vorbereiten. Im Graphen am bisherigen Befehlsplatz aktivieren, gepufferte Nachrichten in Reihenfolge zustellen. Fehler an derselben Stelle einmal als `processorerror` melden. Keine parallelen ungeschützten Zugriffe auf denselben Context.
3. **P11c** — Für JSC zuerst einen instrumentierten `ScriptHost` in `G/tests/resource_lifetime.cpp` ergänzen. `WorkletNode::finish` räumt bereits auf. `Context::collect` in `G/xg_graph.cpp:577ff.` trennt freigegebene Knoten. `Engine::renderQuantum` übergibt Besitz über die SPSC-Ringe, `Engine::collect:897–921` löscht später. `G/xg_jsc.cpp:238` löst JS-Referenzen. Ein laufender Knoten wird nicht allein durch Fehlen einer JS-Referenz sofort gelöscht. Die behauptete Use-after-free-Kette ist unbelegt. Echte Prüfpunkte sind Doppel-Freigabe, Lebensdauer des Hosts, VM-Lock und ein voller Ring.
4. Normales Ende, Konstruktorfehler, Verarbeitungsfehler, Nachricht vor Start, Disconnect, Context-Close und Ring-Sättigung erzwingen. Identität, Thread und letzte Nutzung jeder Referenz aufzeichnen. Nur bei lebendem Host nach garantiert letzter Nutzung freigeben. Falls erforderlich einen separaten sicheren Freigabezeitpunkt außerhalb des Renderns einführen. Beim Shutdown erst Rendering anhalten und Ringe leeren, dann Host zerstören. Keine pauschale Verschiebung von JSC-Freigaben in den Audiothread.

**Abnahme** — B3 und B4, alle registrierten Prozessoren und unbekannter Fallback, Startzeit und erster hörbarer Frame, keine zweite Konstruktion, Freigabe genau einmal. Eine allgemeine Verlagerung der JSC-Laufzeit auf einen anderen Thread ist ein eigener Entwurf mit explizitem Latenzvertrag.

### P12 · Audio-Callback begrenzen — N1 102–110, 176, N3 63

| Reihenfolge | Beleg und kleiner Patch | Abnahme |
|---|---|---|
| 1 | `G/xg_worklet.cpp:151–163` füllt bei konstantem Zweig 128 Werte, dann vergleicht es sie. Nur `v[0]` schreiben und Länge 1 setzen, nachdem alle nativen Leser auf korrekte Längennutzung geprüft sind. Bei echter a-rate die Konstanzerkennung erhalten. `G/xg_engine.cpp:526,783` die RFL-Klassifizierung einmal beim Erzeugen des Commands speichern. | Gleiche Parameterwerte und Arraylängen für statisch, moduliert, Rampen und Teilblöcke. Identische Reihenfolge zusammengefasster RFL-Updates. |
| 2 | `D/AudioEngine.h:111–118` erzeugt temporären MIDI-Puffer. JUCE `MidiMessageCollector.cpp:83ff.` hält `midiCallbackLock`. Puffer außerhalb vorbereiten und wiederverwenden. Vor Ersatz des Collectors tatsächliche Anzahl Producer und Zeitstempelsemantik feststellen. Bei mehreren Producern vor dem Audiothread serialisieren. | MIDI-Bursts, RPN, Bend, NoteOn/Off und Panic bei Sättigung. Keine hängenden Stimmen. Pufferwiederverwendung allein beseitigt den Lock nicht. |
| 3 | `G/xg_worklet.cpp:211` kopiert den PCM-Vektor. Feste Chunk-Slots mit Rückgabe durch Consumer und gezähltem Engpass einführen. `xg_engine.cpp:713` nutzt bereits `try_lock`. Rückstau bei nicht übernommenen Events begrenzen. | Event-Consumer künstlich verzögern. Audio läuft weiter. Bei Aufnahmeverlust explizit Fehler melden, keinerlei unbemerkte Lücken. |
| 4 | `G/xg_node.h:147–205` und `xg_graph.cpp:609` auf Inserts, Erase und letzte Referenzfreigabe instrumentieren. Vorbereitete Einträge oder Slots und vorhandene Retirement-Ringe verwenden. `reserve` allein verhindert keine Einzelallokation eines Map-Knotens. | Dauerlauf mit wechselnden Buffern, Blob-IDs und Connect/Disconnect. Kein Wachstum nach Entleerung, kein blockierendes Warten auf freie Plätze. |

**Schutzregel** — Debug-Guard nur im markierten Renderbereich. Nach Aufwärmen Allocation, Free, wartende Locks und Deadline je eigener Messstelle zählen. Native Standardpfade nach und nach auf null eigene Heap-Operationen und null blockierende Locks festlegen. Kalte Initialisierung, JSC und fremde Plug-ins separat ausweisen. Ein grüner synthetischer Test garantiert keine Echtzeitfähigkeit fremder Erweiterungen.

### P13 · Transport mit expliziter Reihenfolge — N1 30, 120–124, 172, N2 133, 196

`R/native_audio_transport.js:83–139` nutzt für größere Puffer bei leerer Queue synchrones XHR, für Blobs existiert zusätzlich ein asynchroner Weg. Ein direktes Ersetzen durch `fetch` kann die Quelle vor ihren Samples aktivieren.

1. Vertragstest in neuer `tests/native_transport_order.test.cjs` mit langsamem, fehlgeschlagenem und vertauschtem Upload. Pro Session und Kontext Sequenz, Ressourcen-ID und Version erfassen. Vorherige Befehle zuerst übertragen. Abhängige Befehle erst nach bestätigter Verfügbarkeit freigeben. Start, Stop und Close dürfen einander nicht überholen. Bei Abbruch wartende Abhängigkeiten definiert verwerfen. Ein einziger Producer veröffentlicht an den Graphen.
2. Asynchronen Weg opt-in auf große PCM-Blöcke beschränken, Byte- und Auftragslimit, Fehler, Rückstau und Wiederholung ohne doppelte Anwendung spezifizieren. Während des Transports ein unveränderliches Abbild verwenden. Alte Shell und Offline-Recorder behalten das bestehende Format. Erst nach B4 auf größeren Projekten als Standard erwägen.
3. Getrennt `setValueCurveAtTime` und WaveShaper-Kurven oberhalb einer gemessenen Schwelle über typisierte Binärdaten übertragen. `Float32`, Offset, Länge, Reihenfolge und Freigabe testen. Legacy-Tap-Pooling nur bei bestätigtem Durchsatzproblem und ohne höhere Aufnahmeverzögerung.

## 4 · Offline-Rechenkosten und Mehrfachimplementierung

### P14 · Ressourcenbudget vor größerer Parallelisierung — N1 142, 154–172, N2 102–108

**Belegt.** `G/xg_spectrogram.cpp:303–304,410` verwendet bis zu acht Worker je Job. `G/xg_morph.cpp:226,295,1814,1907` verschachtelt Bass-/Hochtonjobs mit paralleler Analyse. `G/xg_stretch.cpp:1065` startet Bandjobs. Zwei JS-Spektrogramme begrenzen diese Pfade zusammen nicht. 17 Threads oder 2,5 GB sind mögliche Schätzungen, keine gemessenen Konstanten.

- **P14a** — Jobweise erwartete Bytes für Input, Arbeitsflächen, Ausgabe und Kopien sowie tatsächliche Spitzen messen. Zuerst pro Prozess ein gemeinsames begrenztes Kontingent für native Offline-Aufgaben einführen. Gerät mit 1, 2 und 8 logischen CPUs simulieren. Ohne freie Kapazität Unteraufgabe im aufrufenden Worker berechnen. Kein Elternjob darf bei belegten Slots auf einen ebenfalls wartenden Kindjob angewiesen sein. Interaktive Vorschau vor Export einplanen, alte Generation früh abbrechen, laufenden Export vor Verhungern schützen.
- **P14b** — `xg_morph.cpp:916–922,1162` temporäre Arrays und Maps als Arbeitsbereich je ausführendem Worker wiederverwenden. Pro Frame nur gültige Bereiche zurücksetzen. `xg_stretch.cpp:144,725–747,1050,1093` unveränderliche Kernel-FFT je Band und Sinc-Tabelle je identischem Step einmal pro Job erstellen. Die Tabelle hat 513 Phasen und eine vom Step abhängige Breite. Keine globale mutable Tabelle. Stereo-Packing und Änderung der Summationsreihenfolge zunächst auslassen.
- **P14c** — STN-Fenster mit 13 Werten und Energieberechnung bei `detectOnsets` erst profilieren. Ein kurzes lineares Fenster kann günstiger sein als eine Deque. Bei wiederholten Summen Präfixsummen mit Referenzvergleich und unveränderter Transientenauswahl testen. PCM-Sichten nur auf ausreichend lange lebender, korrekt ausgerichteter Nutzlast verwenden.

**Abnahme** — Dieselbe Mono-/Stereo-Datei mit kurzem und langem Ausschnitt, Stretch 0,5/1/2, Morph mit optionalen Bändern, parallelem Pan und Wiedergabe. Threadmaximum, RSS, Jobzeit, Abbruchzeit und Audio-Overruns vor/nach erfassen. Bei geändertem Klang, dauerhaftem Rückstau oder schlechterer Interaktion auf sequentiellen Referenzpfad zurückschalten.

### P15 · Gemeinsame numerische und Protokollbausteine — N1 180–186, N2 125–135, N3 64

1. **JSON und Base64 separat.** `G/xg_engine.cpp`, `Reader`, und `G/xg_native_worklets.cpp`, `JReader`, behandeln Unicode-Escapes einzeln. Einen gemeinsamen Testsatz für gültige Nachrichten, Escapes einschließlich Surrogatpaaren, ungültige Zeichen, vollständigen Verbrauch, begrenzte Schachtelung, Größen und Tag `\u0001t` aufbauen. Erst dann gemeinsamen Reader mit Adaptern einführen. Für Base64 variablen Decoder und vorreserviertes `decodeBase64Exact` getrennt erhalten. Keine neue Allokation auf dem RT-Pfad.
2. **FFT.** `FftPlan` in `xg_spectrogram.cpp:29`, `xg_morph.cpp:64`, `xg_stretch.cpp:37` und `xg_extract.cpp:70`. Dazu `RealFft` in `xg_timbre.cpp` und `Fft` in `xg_dynamics.cpp:329`. „Fünf identische FFTs“ ist zu grob. Richtung, Normierung, Präzision, Fenster, Bitreihenfolge und Eigentümer des Scratch je Funktion dokumentieren. Mit Spektrogramm beginnen, alte und neue Implementierung auf Impuls, DC, Sinus zwischen Bins, Nyquist, Rauschen und Stille vergleichen. Pro Commit nur einen Nutzer wechseln. Plan unveränderlich, Scratch getrennt, Cache nach Größe und Typ begrenzt, kein Lock im Renderpfad.
3. **Portabilität.** `G/CMakeLists.txt` baut den Graphen ohne JUCE, aber optional mit JavaScriptCore und mit threadspezifischen Pfaden. Für WASM nur den eigenständigen Offline-Kern extrahieren, siehe A06. Bestehende Optionen `-fno-fast-math` und `-ffp-contract=off` beachten.

### P16 · Donor-Analyse ohne unbemerkten Klangwechsel — N1 148–152, 188

`src/app/forge/05_forge_state_and_analysis.js:45` mit `TNe`, Aufrufer `06_donor_audio_and_audition.js`, `src/forge/module_bundle/07_donorBodyModel.js:169,255–282` mit `analyzeDonorBodyV3` und `G/xg_timbre.cpp:750–778` vergleichen. Die zusätzlichen harmonischen Projektionen messen Frequenzen, die zwischen FFT-Bins liegen können. Der nächste FFT-Bin ist kein gleichwertiger Ersatz.

1. Fixtures für gestimmten und mikrotonalen Ton zwischen Bins, transientes Material, Rauschen, Stille und Stereo mit ungleichen Pegeln. Ergebnisse für F0, Teiltonamplitude/-phase, Restenergie, gewählten Ausschnitt, Donor-Metadaten und hörbaren Resynthesevergleich sichern. Abweichende Auflösungsmodi und Abbruchmöglichkeiten getrennt abbilden.
2. Zuerst identische Fenster und Autokorrelationsresultate pro Eingabefenster wiederverwenden. Phasordrift der Rekursion gegen direkte Sinus-/Kosinusprojektion messen. Nur bei belegtem Fehler periodisch renormieren. Erst anschließend JS-Implementierungen über einen Kern mit zwei Adaptern vereinigen, wenn ihre Verträge übereinstimmen.
3. Interpolierte FFT, Chirp-Z oder andere Projektionen separat gegen die eingefrorenen Referenzen bewerten. Vor dem Austausch Fehlerschranken je Messgröße festlegen. Bestehende Tests `tests/dual_donor_aligned.test.cjs` und `tests/spectral_donor_extract.test.cjs` ergänzen. Den historischen Donor-Befund aus `tests/spectral_paint_core.test.cjs:273` gesondert reproduzieren. Keinen Pegelschwellwert für einen grünen Test absenken.

## 5 · Was von der quantitativen Diagnose übrig bleibt

N2 4–146 und N3 10–54. Alle Größen sind Bytes. Für Quelltext wurden die mit `git ls-files` versionierten `.js` und `.ts` unter `src/` ausgewertet, einschließlich Vendor, Worklet-Strings, Kommentaren und eingebetteten Daten. HTML-Zahlen stammen aus dem ausgelieferten kompakten `index.html`, gezählt als UTF-8-Textinhalt der Tags mit Python `HTMLParser`. Andere Grundgesamtheiten ergeben andere Werte.

| Frage | Befund auf ab5d3e6 | Folgerung |
|---|---|---|
| Manifest und Hauptmodul | 416 verschiedene `sources[].files`, davon 332 unter `src/`. 180 Dateien in `js-010-main-bundle`. 332 JS/TS-Dateien mit 10.870.417 Bytes. | Die 416 schließen u. a. Styles ein. Der Hauptblock hat eine erhebliche gemeinsame Namensumgebung. |
| Breite Quellen | `max(len(Zeile)) > 2000` oder `len(Text)/Anzahl Zeilen > 300` mit `splitlines()` trifft 60 Dateien mit 6.783.924 Bytes, **62,41 %**. `src/post-oct/` umfasst 30 JS-Dateien mit 1.970.899 Bytes. | Bestätigt die Größenordnung. Die breitesten Zeilen enthalten auch React, Atlas und WASM. Eigenen Code gezielt auftrennen. `02_worklet_and_voice_backend.js` erreicht 75.861 Zeichen, `02_bass_and_rack.js` 57.432. |
| TypeScript und Native | 9 TS-Dateien, 100.105 Bytes. Jeder der neun `__XenTs_*`-Namen kommt in genau einer JS-Datei vor. Unter `native/` 61 Dateien mit Endungen `.cpp/.h/.hpp/.mm` und 1.128.904 Bytes. | Adapter können gewollte Grenzen sein. Die 75 Dateien des Audits sind mit diesem Filter nicht reproduzierbar. |
| Startlast | 1 Modul 5.272.874 Bytes, 11 klassische Scripts 168.615 Bytes, 29 inerte XenSonar-Scripts 3.974.796 Bytes. JSON-LD separat. 78 Styles mit 978.043 Bytes, 1.026 wörtliche `!important`. | Script-Bytes sind keine gemessene Parsezeit. Fünf XMEM-Scripts in `src/index.template.html:66–71` sind als optional gekennzeichnet. Ein Datenattribut allein verhindert keine Skriptausführung. |
| Events und globale Namen | Muster `\bxensonar:[\w.:-]+` ergibt 143 Namen, davon 64 in nur einer Datei. `(?:window\|root\|globalThis)\??\.(__\w+)` findet 153 Namen, darunter `__XenFFT` in 25 und `__XenDesktop` in 22 Dateien. | Namen in einer Datei können lokale Sender und Empfänger, dynamische Namen oder native Aufrufe haben. Die behaupteten nur gelesenen oder geschriebenen Symbole vor Löschung per AST und Laufzeit bestätigen. |
| Persistenz | 124 verschiedene zitierte Literale nach Muster `xensonar.` plus Wortzeichen, Punkt, Doppelpunkt oder Bindestrich. `indexedDB` in 20 Dateien. | Keine verifizierte Anzahl tatsächlich geschriebener Schlüssel. Versionierte Leser bleiben nötig, solange alte Sessions importiert werden. |
| Ausführung | `new Worker(` mit optionalen Leerzeichen 21-mal in 18 Dateien, `URL.createObjectURL(` 57-mal in 41. Direkte Konstruktorformen `new [window.]AudioContext(` 8-mal in 7 Dateien und Offline-Variante 6-mal in 5. | Alias- und dynamische Konstruktoren fehlen. Gleichzeitig offene Geräte, aktive Worker und URL-Leaks erst durch Start-/Ende-Zähler entscheiden. |
| DSP und RPC | 14 Treffer auf `\bregisterProcessor\s*\(` in 13 Dateien, 13 Namen in `R/native_audio_shim.js:669` und `G/xg_native_worklets.cpp:4765–4814`. 5 Offline-DSP-Routen und 11 erlaubte POST-Routen insgesamt. | Registrierungsstellen und eindeutige native Prozessoren sind verschiedene Größen. Probe, dynamische Namen und Hilfs-Worklets separat auflisten. |
| Gesten und Zeit | Wörtliches `addEventListener(` in Wave UI 72-mal, Spectral Paint 81-mal, Lab 66-mal und Canonical 64-mal. In 37 Dateien kommen mindestens drei der vier Formen `performance.now(`, `Date.now(`, `.currentTime` und `requestAnimationFrame(` vor. | Die engeren Auditwerte 87 bzw. 26 sind filterabhängig. Listener können zu unterschiedlichen Elementen und Lebensphasen gehören. Mehrere Uhren sind normal, unkontrollierte Umrechnung ist der Prüfpunkt. |
| Pitch und Synths | `Math.pow(2, … /1200` mit bis zu 60 Zeichen dazwischen in 33 Dateien. Strikter Vergleich rechts mit einem der Literale classic, entrophon, nodal oder sample in 32 Dateien. | Nicht jede Potenz ist ein Tuning-Problem, nicht jedes `sample` ein Dispatch. Herkunftsverlust an Übergängen testen. |
| Testbestand | 634 versionierte Dateien unter `tests/`, 532 davon `.cjs` einschließlich Helfern und Fixtures. Alle 195 gelisteten Einträge existieren. | Weder 81 Einträge noch ein Anteil „ungetesteter Dateien“ beschreibt die aktuelle CI. E2E, native Tests und Referenzdaten separat ausweisen. |

**Bewertung der zentralen These.** Die wiederkehrenden Grenzprobleme sind im Code sichtbar. P01 zeigt sogar einen konkreten Identitätsverlust. Die Aussagen über 303 Patch-Tags, prozentualen kognitiven Aufwand, garantiert halbierten Wartungsaufwand und zwangsläufige VM-Deoptimierung sind keine belastbaren Maße für eine Freigabe. Die vier Achsen aus N3 sind als Entwurf brauchbar, wenn jede einen tatsächlichen Übergang vereinfacht.

## 6 · Architektur in sechs einzeln rücknehmbaren Piloten

### A01 · Bestehende Test- und Build-Grenzen festigen — N2 78–82, 142–156, 190–196, N3 56–66

**Start nach P00.** In `.github/workflows/build-check.yml` und `desktop.yml` die bestehenden getrennten Jobs erhalten. Linux setzt bereits `BUILD_TESTING=ON`, `XEN_BUILD_ID`, CTest, Shell-Selbsttests und native A/B-Vergleiche. `actions/*@v4` und die Node-Version für das Projekt sind unterschiedliche Laufzeiten. Vor einem eigenen CI-Commit unterstützte Action-Versionen und Runner-Anforderungen prüfen. Windows/macOS bleiben außerhalb dieses Auftrags.

- Testinventar nach schneller Node-Prüfung, Browser-E2E, CTest, Linux-Shell, Benchmark, Fixture und historischem Probe-Skript klassifizieren. Für jede neue Regression einen ausführbaren Job benennen. Nur stabile funktionale Grenzwerte blockieren CI. Ungenaue Zeitmessungen zunächst als Artefakt ausgeben.
- `tools/build.cjs:19ff.` und `tools/build.py:35ff.` starten derzeit pro TS-Modul `tools/ts_module.cjs`. Optional einen gemeinsamen Batch-Modus hinzufügen. Manifest-Reihenfolge, Trennzeichen, TS-Isolation, Fehlermeldung samt Quelldatei und Bytegleichheit beider Builder unverändert. Drei kalte und warme Builds messen. Keinen neuen Buildpfad parallel zur existierenden Pipeline etablieren.
- Fünf überprüfbare Regeln aus N3 schrittweise aktivieren. (1) Neue modulübergreifende Globals brauchen einen Besitzer. (2) Neue Standard-RT-Pfade bestehen P12. (3) Gemeinsame DSP-Änderungen bestehen B3 und A/B. (4) Neue Übergaben erhalten Vertragsfixtures. (5) Build, Tests und Linux-Modusbits bleiben grün. Bestandsverstöße nur mit geprüfter Baseline erfassen. `Date.now` für Kalenderdaten bleibt legitim.

### A02 · Fünf Verträge mit je einem wirklichen Nutzer — N2 50–68, 110–133, N3 13–54, 65, 87–93

Neue kleine Typen unter `src/ts/runtime/` mit Einbindung über `source-manifest.json` vorschlagen. Nur tatsächlich übertragene Felder zwischen TS und C++ teilen. Lokale Klassen, DOM-Objekte und rohe Speicherzeiger gehören nicht ins gemeinsame Format.

| Vertrag | Mindestinhalt und Invariante | Pilot und Test |
|---|---|---|
| Pitch | `hz` endlich und positiv. Optional Referenzfrequenz, Rationalzahl oder Cent-Abstand, Skalen-ID, Stufe und Root. Explizite Angabe, welche Darstellung maßgeblich ist. | `src/ts/nodal/residentNodeTuning.ts` → `src/audio/rfl/03_nodal_direct.js` → Registry. A4 abweichend von 440 Hz, mikrotonale Ratio und periodische Skala ungleich Oktave. Frequenz und Herkunft beim Roundtrip erhalten, MPE erst am Ausgang quantisieren. |
| Time | Kontext-ID, Epochennummer, ganzzahliger Frame und Rate. Musikalische Zeit aus Tempo-Map, visuelle Zeit aus verankerter Interpolation. | A03. Suspend, Seek und Ratenwechsel dürfen alte Ereignisse nicht neu abspielen. |
| Material | `id, revision, sampleRate, frames, channelCount` plus lokal kontrollierter PCM-Zugriff. Halboffenes Änderungsintervall `[start,end)`. Unveränderliche Revisionen benötigen Besitz oder Copy-on-write. | A04. Ein editierter rechter Kanal entwertet genau die abhängigen Ansichten. Ein eingefrorenes JS-Objekt macht Float32Array-Inhalte nicht unveränderlich. |
| Voice | Provider-ID, Lane, Key-ID, Voice-ID, Pitch, Startframe, Fähigkeiten und kontrollierter Lebenszyklus. | Classic-Pilot unten. Pro akzeptiertem Trigger genau eine Stimme, Stop und Panic idempotent. |
| NativeRPC | Version, Operation, Session, Request-ID, Kontext und Generation soweit nötig, Payload-Typ, Größe, Erfolg, Fehler und Abbruch. | Bestehendes `XSPC` v1 als erste gemeinsame Binärfixture. JS erzeugt gültige und ungültige Fälle, C++ liest sie und liefert maschinell prüfbares Ergebnis. Bestehende Wire-Formate an der Grenze adaptieren. |

**Voice-Durchstich.** `src/mix/01b_synth_registry.js:50–64,142,195,237–256` registriert Classic, Nodal, Entrophon und Sample ohne eigenen Trigger. Bei Built-ins muss `directDispatch` explizit aktiviert werden. In `src/audio/05_live_voice_runtime.js` den vorhandenen Classic-Zweig für genau eine Lane als interne Funktion aufrufbar machen. Die Registry ruft diese Funktion auf, ohne wieder in den allgemeinen Router einzusteigen. Erst im Schattenbetrieb die Auswahl vergleichen, niemals doppelt spielen. Danach die Lane hinter Schalter aktivieren. Bei bereits angenommenem Trigger kein zweiter Legacy-Start. `tests/synth_registry_and_mpe.test.cjs` um Trigger, Bend, Sustain, Stop, Panic, Hold, Thunder und nicht unterstützte Fähigkeiten erweitern. Anschließend erst weitere Lanes, Sample, Nodal und Entrophon einzeln migrieren. `src/sessions/v2-session-store.js` muss alte IDs weiterhin laden. UI- und Session-Verzweigungen nur bei identischem Verhalten abbauen.

**NativeRPC-Inventar.** `D/LocalServer.cpp:222–252` prüft Token und Content-Length. Bestehende Pfade mit Präfix `/__xen_` sind `save`, `buffer`, `blob`, `dsp_stretch`, `dsp_morph`, `dsp_extract`, `dsp_timbre`, `dsp_spectrogram`, `encode_flac`, `decode` und `vst_render`. Buffer, Blob und Stretch haben 256 MiB Limit, die übrigen 512 MiB. Pro Operation JS-Sender, Empfänger, Byteordnung, Kanalformat, Längenprüfung, Sessionbindung, Abbruch und Fehlerantwort als gemeinsame Fixture erfassen. Grenzen über reine Prüfmethoden testen. Den bestehenden Zugriffsschutz und alte Clients erhalten.

### A03 · Audiozeit, Gesten und Raumwechsel — N2 70–76, 96–100, 174–178, N3 19–30, 42–54

- **Zeit.** `src/startup/02_runtime_hygiene.js:114–221` enthält bereits `__XenVisualClock`. `R/native_audio_shim.js:1186ff.` extrapoliert native Stempel. Diesen Pfad mit Wave-Playhead und Multitrack als Pilot verwenden. Pro aktivem Kontext eine Sample-Zeit, keine globale Umrechnung zwischen unabhängigen Kontexten. Monotone Zeit nur für Interpolation und Fristen. Bei Seek, Resume, Gerätewechsel oder neuem Kontext Anker verwerfen, bei Suspend nicht weiterlaufen. Tests mit Fake-Uhr, Tempowechsel, Hintergrund-Tab und 60/120 Hz. Cursorbewegung darf nie auf einen Audiostempel warten.
- **Kontexte.** Erzeuger u. a. `src/runtime/instrument/03_selection_and_recording_tools.js:264`, `src/forge/editor/06_output_routing.js:17`, `src/app/forge/07_preview_cache_and_controls.js:34` und `src/rooms/canonical.js:940–942`. Dauer, Rate, Ausgabegerät und Besitzer protokollieren. Nur kompatible Live-Vorschauen über explizites Ausleihen und Freigeben teilen. Offline-Rendern und MediaStream-Brücke separat lassen. Das Schließen einer Vorschau darf den Live-Raum nicht verstummen lassen.
- **Fokus.** `W/ui-w01.js:10,133–139,744–745,1298ff.` und `src/rooms/lab.js:3791` enthalten bereits Regeln für geparkte Räume. Pilot für Space und Undo mit Vorrang Textfeld/Dialog, laufende Pointer-Geste, aktiver Editor, sichtbarer Raum. Owner bei `pointerup`, `pointercancel`, verlorenem Capture, Blur, Parken und Dispose lösen. Testmatrix mit Scratch, Stereo, Texteingabe, Drag über Raumwechsel, Ctrl+Z/Y und Doppelklick. Genau eine Aktion pro Geste. Erst danach einzelne `stopImmediatePropagation`- oder Suppress-Flags entfernen.
- **Bus.** `src/ts/runtime/roomBus.ts` bietet synchrones Publish und eine einmalige Mailbox mit TTL. `src/post-oct/033-xen-multitrack-shared.js:23–34,147–159` liefert zweimal an `forge:send-to-editor-file`. `src/rooms/lab.js:3256` konsumiert. Für einen nächsten Raumübergang zuerst Sender und Empfänger erfassen. Benachrichtigung über Publish, einmalige Übergabe über Deliver mit Timeout und Abort. Bereits angenommenes Dokument darf nicht durch paralleles DOM-Event erneut geöffnet werden. Für den bestehenden Pfad auch das Warten auf `accepted` nach Zustellung testen. `tests/ts_mod08_room_bus.test.cjs` erweitern. Lokale DOM-Ereignisse bleiben lokal.

### A04 · Material, Persistenz und optionales Rezept — N2 84–92, 110–123, 180–182, N3 32–40, 71–82

Nach P01 und P08 `W/ui-w01.js:409–416` mit `scratchPeakAsset` und `W/spectral-w01.js` als ersten gemeinsamen Nutzer wählen. Die Wave-Revision, Kanalansichten, Sample-Rate und Bereich direkt an einen Adapter übergeben. Ableitungen nach Identität, Revision, Ausschnitt, Algorithmusversion und Parametern indizieren. Nur kontrollierte Revisionen dürfen den exakten Puffervergleich umgehen. Undo darf eine frühere Revision wiederverwenden, ein abgezweigter neuer Edit benötigt eine eindeutige Identität. Tests für Undo→neuer Edit, Copy/Paste, Cross-Room und Session-Wiederherstellung.

Anschließend zunächst eine Schlüsselfamilie aus `src/sessions/v2-session-store.js` hinter eine versionierte Speicherfassade stellen. Eigentümer, alte Leser, neues Format, Quotenfehler und Rollback dokumentieren. Mit `src/ts/runtime/workspacePackageCodec.ts` und XMEM-Piloten abgleichen. Altbestand erst nach erfolgreichem Schreiben und Wiedereinlesen migrieren. Keine automatische Löschung unbekannter Schlüssel.

Ein nichtdestruktives Rezept nur als späterer Versuch für **einen deterministischen** Offline-Operator. Eingaberevision, Parameter, Seed und Kernversion speichern, Export erneut rendern und vergleichen. Zustandsbehaftete Plug-ins, externe Quellen und nicht reproduzierbare Ergebnisse als Audio einfrieren. Bestehende Projekte weiterhin ohne Rezept laden.

### A05 · Modulgrenzen und CSS — N2 14–46, 138–140, 152–156, 184–188, N3 62

`src/startup/00_room_and_function_dispatch.js:5–7,28–54` wertet verzögerten Code im Modul-Scope aus. `loadKind` prüft Schlüssel, Abhängigkeiten und Zyklen, speichert Exporte und leert den Tag. Direkter `eval` erlaubt lexikalischen Zugriff. Eine bestimmte V8-Deoptimierung oder ein Zeitgewinn ist daraus nicht ableitbar.

1. Mit den vorhandenen Werkzeugen in `tools/slim` freie Namen einer kleinen Funktionsinsel erfassen. Eingebettete Worker-, Worklet- und WASM-Texte als gesonderte Einheiten behandeln. Einen Export mit expliziten Abhängigkeiten über eine gebaute Factory bereitstellen. `new Function` ändert den Scope und ist kein sicherer Austausch.
2. Bestehenden Loader für andere Inseln lassen. Abhängigkeiten, Fehlerzustände, zweifacher Abruf, zyklische Abhängigkeit, verzögerter Erstzugriff, Offline-Start und Dateigröße testen. XMEM-Opt-in-Code erst nach Prüfung der Initialisierungseffekte verschieben. Danach einzeln lesbar formatieren und Herkunft bzw. Generator dokumentieren. Jede Änderung muss beide Builder und Browser-/Linux-Start bestehen.
3. CSS-Pilot auf eine isolierte Wave-Komponente begrenzen. Vorher und nachher berechnete Stile und Screenshots für Fokus, Hover, deaktivierten Zustand, Zoom und schmale Ansicht vergleichen. Ungeschichtete normale Regeln gewinnen vor geschichteten. Bei `!important` kehrt sich die Layer-Reihenfolge um. Keine automatische Umsortierung aller 78 Blöcke. Rückweg ist der bisherige Abschnitt an identischer Position.

### A06 · WASM nur nach gemessenem Pilot — N2 125–135, 166–172, N3 64, 75–82

`tools/wasm-poc/fft.cpp`, `fftbench.cjs` und `spaint_bench.cjs` als vorhandene Versuche auswerten. Nach P02 und P15 den Spektrogramm-Kern in einem einzelnen Browser-Worker ohne JSC, JUCE, verschachtelte Threads und ohne zwingendes SharedArrayBuffer erproben. Eingabe zunächst `XSPC` v1, Ausgabe identisches Levelraster. In die Standalone-Datei einbetten, Offline-/Dateistart, fehlendes WASM, Worker-Abbruch und JS-Rückfall testen.

Vergleich mit JS und Native für dieselben Samples, FFT-Größen, Mono/Stereo, Zoom und Pan. Erst Rasterabweichung je Pixel, dann Instanziierung, Kopierkosten, End-to-End-Zeit, Speicher und zusätzliche Bundle-Bytes ausweisen. Kein Wechsel bei schlechterer Interaktion oder ungeklärter Abweichung. Weitere Kerne einzeln freigeben. Worklets haben eigene Latenz- und Speicheranforderungen und bleiben ein separater Auftrag. Gemeinsamer C++-Quelltext garantiert keine plattformübergreifende Bitgleichheit.

## 7 · Reproduktion und Abnahme

Alle Befehle ab Repository-Wurzel. Ausgangslauf mit Node 22.24.0. Die Shell-Beispiele setzen Bash voraus. Nach Änderungen an Manifest, `src/` oder Styles das versionierte `index.html` mit der Projektpipeline neu erzeugen. Die kompakte Auslieferung nie von Hand ändern.

### B0 · Vergleich der Hauptfassung mit der Referenz

Der eigenständige Prüflauf `tools/native-ab/neon_contracts.cjs` lädt den vollständigen Shim. Er übergibt die Aufzeichnung des eingebauten Record-Transports an `xg_render` und liest echte Float32-Ausgabe. Für den Hold-Port werden Upload-Promises kontrolliert aufgelöst. Die Spektralprobe ruft das öffentliche `levels` auf, führt die JS-Zeitscheiben aus und vergleicht fertige Rohpegel. Die Probe benötigt Node und das ausführbare Programm aus B3. Die neuen Dateien aus diesem Auftrag müssen im Checkout liegen.

```bash
node tools/native-ab/neon_contracts.cjs build/neon/graph/xg_render
node tools/native-ab/neon_contracts.cjs build/neon/graph/xg_render --check
```

Der erste Aufruf erstellt JSON Lines auf stdout. Mit `--check` steht 0 für alle Sollwerte erreicht, 1 für Abweichungen und 2 für einen Ausführungsfehler. Auf dem hier geprüften Main ist 1 zu erwarten. Protokolle stehen unter [main.jsonl](neon-reference/main.jsonl) und [ref.jsonl](neon-reference/ref.jsonl). Vor einem Commit mit nur einem Teilpatch ausschließlich die zugehörigen Fälle und die unveränderten Kontrollen vergleichen.

| Fall | Hauptfassung | Versuchskopie | Bedeutung |
|---|---|---|---|
| different-source-control | [0, 0.75] | [0, 0.75] | Beide Quellen behalten den jeweils aufgenommenen Stand bei Änderung an Index 64. |
| different-source-unsampled | [0, 0] | [0, 0.75] | Index 1 fiel durch das Stichprobenraster. |
| same-source-immediate | 0 | 0.75 | Mutation nach Zuweisung und vor Start im selben Zeittakt. |
| same-source-delayed | 0 trotz 2 Uploads | 0.75 bei 1 Upload | Die früh gebundene Quelle behielt die alte Instanz. |
| stop-own / closed | jeweils keine Nachricht | jeweils keine Nachricht | Korrekte Unterdrückung bleibt bestehen. |
| stop-other | keine Nachricht | ID 1 | Eine andere Taste darf die erste nicht entwerten. |
| next-gesture | keine Nachricht | ID 2 | Der letzte Wert der neuen Geste geht ohne weitere Bewegung durch. |
| independent-gestures | ID 1 und 3 | ID 1, 2 und 3 | Ein Warteplatz je Port konnte ID 2 überschreiben. |
| pan-128 | 63 übernommen, 0 Fehler | 63 übernommen, 0 Fehler | Exakte Wiederverwendung einer ausgerichteten Ansicht bleibt möglich. |
| pan-32 | 64 übernommen, 822 fehlerhafte Pegel | 0 exakt übernommen, 0 Fehler | Vergleich mit kalter Berechnung von 2.048 Pegelzellen. |

**Ergebnis** — Von 11 Fällen erfüllten auf Main 4 und in der Versuchskopie 11 die Sollwerte. Vier PCM-Fälle wurden mit dem vorhandenen Linux-Graphen gerendert. Die Hold-Tests prüfen die gesendeten Nachrichten des Originalports, keine akustische Wirkung des Empfänger-Worklets. Der Pan-Test prüft die gemeinsame JS-Cachelogik, kein GPU-Bild. B2 erreichte in der Kopie 78/78. Dort erzeugten beide Builder dieselben 10.408.006 Bytes. Die vollständige kuratierte Suite wurde nur auf dem Ausgangsstand ausgeführt.

**Referenz nachstellen** — Ausschließlich in einer frischen Versuchskopie von `ab5d3e6` mit Build-Abhängigkeiten arbeiten. Den Probe-Runner nach `tools/native-ab/` und die vier Diffs nach `docs/neon-reference/` kopieren. Der native Graph ist für beide Durchläufe identisch.

```bash
set -e
for step in P00 P01 P01b P01c
do
  git apply --check "docs/neon-reference/$step.patch"
  git apply "docs/neon-reference/$step.patch"
done
node tools/build.cjs
python3 tools/build.py --check
node tools/native-ab/neon_contracts.cjs build/neon/graph/xg_render --check
```

Die Quellpatches enthalten kein generiertes HTML. Für eine spätere Integration den Build aus dem eigenen Stand erstellen und mit B1, B2 sowie den relevanten Systemtests absichern.

### B1 · Build und kuratierte Regressionen

```bash
node -v
npm run lint
node tools/build.cjs --check
python3 tools/build.py --check
npm test
```

**Ausgeführt.** Beide Builder bestätigen dieselben 10.408.004 Bytes mit SHA-256 `b05495540368ccf652d0094ea49e6dcb6b544fae1802b985a8b9394c3f79bca1`. Dieser Hash kennzeichnet ausschließlich die Ausgangsversion. Lint prüft hier lediglich die Syntax von `server.js` und `tools/build.cjs`. `npm test` meldet **PASS 195, FAIL 0** für die kuratierte Liste.

### B2 · Zusätzliche Auswahl mit Desktop und Editor

```bash
node --test tests/{desktop_linux_parity,desktop_live_latency,spectral_native_queue,forge_dirty_raster,spectral_cursor_perf,ts_mod08_room_bus,synth_registry_and_mpe}.test.cjs
```

**Ausgeführt.** 77/78 Subtests bestanden. Der einzige Fehler in dieser Auswahl ist die Quelltextprüfung aus P00. B1 und B2 überschneiden sich und zählen unterschiedliche Einheiten. Die Ergebnisse nicht addieren. Neue Tests aus den Paketen separat ausführen und nach erfolgreicher Integration in die geeignete Liste aufnehmen.

### B3 · Linux und C++-Graph

```bash
cmake -S native/desktop -B build/neon -G Ninja -DCMAKE_BUILD_TYPE=Release -DBUILD_TESTING=ON
cmake --build build/neon --parallel 2
ctest --test-dir build/neon --output-on-failure
```

Bei Bedarf `-DXEN_JUCE_DIR=/pfad/zur/lokalen/JUCE-Kopie` an die Konfiguration anhängen. Das Projekt passt die lokale JUCE-Kopie an. Linux-Abhängigkeiten und Referenzversionen stehen in `.github/workflows/desktop.yml`. Für die spätere Prüfung mit Sanitizern einen separaten Build mit Debug-Symbolen und eigenem Verzeichnis anlegen.

**Ausgeführt wurde CTest im vorhandenen Release-Build** unter `/tmp/xbuild` mit JSC, kein neuer nativer Build in diesem Planungsschritt. Alle fünf Ziele bestanden, `xen_native_resampler_test`, `xg_scheduled_targets`, `xg_offline_kernels`, `xg_resource_lifetime` und `xg_partial_render`. Sie decken die vorgeschlagenen neuen Negativ- und Nebenläufigkeitstests noch nicht ab.

### B4 · Messungen und Systemtests für die Umsetzung

```bash
BIN="$PWD/build/neon/XenSonarDesktop_artefacts/Release/XenSonar"
node tools/native-ab/run_ab.js build/neon/graph/xg_render
node tools/native-ab/late_check.js build/neon/graph/xg_render
node tools/native-ab/cursor_bench.cjs "$BIN" 3
node native/desktop/tests/forge_paint_bench.cjs "$BIN" 3 cpu
XEN_DESKTOP_SELFTEST=1 XEN_DESKTOP_NATIVE_ENGINE=1 XEN_DESKTOP_MEASURE_THREAD_CPU=1 \
  XEN_DESKTOP_SELFTEST_SCRIPT=native/desktop/tests/selftest_rooms_native.js \
  XEN_DESKTOP_SELFTEST_DELAY=8000 timeout 240 "$BIN"
```

Mit nutzbarem GPU-Renderknoten den Forge-Lauf zusätzlich mit `both` durchführen. Browser-A/B braucht Playwright mit Chromium, die Shell eine sichtbare Linux-Anzeige. Die Selbsttests für `native`, `cursor` und `dsp` analog zu `desktop.yml` ausführen und den gemeldeten `pass`-Wert prüfen. Bei UI-Änderungen auch `tools/run_e2e.sh`. Diese Messungen, physische Eingabelatenzen, reale Plug-ins und Sanitizer wurden für die vorliegende Planung nicht erneut ausgeführt.

#### Linux-WebKit-Gegenlauf zu P09 ab `d9224a2`

- JavaScriptCore ordnete 4.944 von 7.239 Stack-Stichproben dem Träger-Supportplan der automatischen Forge-Vorschau zu. Die isolierten Gegenproben mit verschobenen Autosaves, weniger Rasterausgaben und zusammengelegten Edit-Veröffentlichungen zeigten keinen stabilen Vorteil. Der ursprüngliche Messablauf erzeugte nur `MouseEvent`s und umging dadurch die damalige `PointerEvent`-Ruheerkennung. Die Probe sendet jetzt beide Ereignisse wie bei einer Mausgeste im Browser.
- Der Renderer hält pro Spanne ein laufendes linkes Maximum und berechnet die rechten Maxima einmal von hinten. Auf einem dichten Raster mit 2048 × 512 Zellen fiel die Medianzeit der isolierten Trägeranalyse in je sechs wechselnden Läufen von 1.799 auf 184 ms. Das dünn besetzte Raster derselben Größe fiel von 91 auf 65 ms. Der Vergleich prüfte identische Regionen und Float32-Amplituden. Die automatische Vorschau berücksichtigt zusätzlich Mausbewegungen und Rasterrevisionen und überprüft die Ruhephase nach der Anzeige ihres Fortschritts erneut. Der explizite Hörstart bleibt auf seinem bisherigen Pfad.
- Ein zusätzlicher Linux-Shell-Gegenlauf zählte beim Kompatibilitätspfad mit `MouseEvent`s und 1,1 Sekunden Pause im gehaltenen Strich elf automatische Renderstarts auf der Ausgangsbasis und keinen mit dem Patch. Die Vorschau wurde nach dem Loslassen fertig. Undo und Redo bestanden.
- Im anschließenden Profil mit beiden Ereignistypen lief in 2.295 JavaScriptCore-Stichproben keine automatische Synthese. In 483 Stichproben lag `__f333Signature` oben im Stack. `__createF352PlaybackRuntime.attach` berechnete die Donor-Identität auch ohne ausgewählten Donor bei Rasteränderungen neu. Im inaktiven Zustand überspringt der Controller diesen Hash. Er erschien in keiner der 1.640 Stichproben im Gegenlauf. Die synchrone Verarbeitung von vier Bewegungen pro Frame sank im Median von 14,2 auf 5,5 ms. Der p95-Frame-Abstand lag in diesen Profilläufen bei 127 und 143 ms. Die Abwahl bricht einen laufenden Auftrag ab. Bei erneuter Auswahl wird die aktuelle Identität aufgebaut.
- Für die Abnahme auf realer Linux-Hardware bei laufendem Audio den Abstand des Werkzeug-Cursors und des Wellenstarters zum Systemzeiger erfassen. In der Forge getrennt Maus, Stift und Ende eines langen Strichs prüfen. Dabei lange Frames und Audiopufferüberläufe mitprotokollieren. Die Xvfb-Messung mit CPU-Rendering erfasst Browser-Frame-Abstände und synchrone Ereignisverarbeitung.
- Der Chromium-Test `wave_spectral_paint` blieb auf `d9224a2` und `eedde0c` beim Vergleich der Morph-Live-Ansicht mit dem fertig berechneten Spektrum rot. Beide Läufe bestanden den Radierer, Apply, Undo und den Frequenzzoom. Die Korrelation der Live-Ansicht war um 0,071 bzw. 0,075 höher als die des Originals. Der Test verlangt 0,1. **Umgesetzt:** `SpectralPaint.liveImage()` koppelt den Warp-Cache jetzt explizit an Session-ID, Render-Revision und vollständiges Basis-Spektrogramm (`baseComplete`, inkl. vollständigem Neuzeichnen beim Abschluss des Basis-Spektrogramms) und legt diesen Zustand über `livePreviewState()` offen (`src/post-oct/015d-xen-wave-spaint-w01.js`). `tests/e2e/wave_spectral_paint.cjs` veröffentlicht vor dem Morph-Abschnitt eine feste 4,5-s-Stereo-PCM-Quelle aus vier harmonischen Partialtönen, wartet auf `baseComplete` sowie `livePreviewState().synced` für die Strichrevision und vergleicht danach gegen das fertig gerenderte Spektrum bei unveränderter Schwelle (`cLive > 0.75 && cLive > cOrig + 0.1`); deterministisch geprüft in `tests/wave_spectral_paint_live_rev.test.cjs`.
- **Umgesetzt (Emilia-Offline-Worker für gezeichnete Figuren):** `src/forge/emilia/01_nodal_carrier.js` misst `carrierTracksMs` und `renderPcmMs` getrennt (`lastRenderTimings()`) und lagert gezeichnete Figuren über `src/forge/lifecycle/01_offline_jobs.js` (`createEmiliaCarrierWorker` in `src/forge/emilia/06_preview_worker.js`, exakte Modulquelle via `__ForgeF33.carrierSupportWorkerSource()` in `src/forge/module_bundle/99_close.js`) mit eingefrorenem, transferiertem Raster-Snapshot aus, sodass Supportplan, Track-Kurven und Stereo-PCM im selben Worker entstehen (inkl. nahtlosem Direkt-Fallback bei Worker-Startfehler). `__f447HearingJobs` in `src/forge_and_melodic/10_audition_and_persistence.js` behält Deduplizierung, Cache-Treffer und Auftragsbesitz und koppelt jeden Auftrag an einen `AbortController`, der bei Gesten-Wiederaufnahme (`__f333Stop()`) oder Cache-Freigabe den laufenden Worker sofort terminiert. Bit-identische Stereo-PCM-, Pitch-, Loop-Längen-, Snapshot-Isolations-, Cache- und Abbruchparität ist in `tests/forge_emilia_carrier_worker.test.cjs` abgesichert.

### Übergabe nach jedem Paket

Im Ergebnisprotokoll pro Patch Commit-Basis, betroffene Funktionen, früher fehlschlagenden Test, neuen Befund, unveränderte Verträge, Messumgebung und eventuelle Restabweichung angeben. Bei einem neuen Fehler auf den kleinsten betroffenen Patch eingrenzen. Der letzte grüne Stand der anderen Pakete bleibt erhalten. Keine Änderung allein aufgrund eines Zahlenwerts aus einem Audit übernehmen.
