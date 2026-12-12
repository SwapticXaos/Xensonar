# XenSonar Browser und Linux · Technisches Audit vom 12. Dezember 2026

Ausgangspunkt ist `8a55b71` auf `main`. Geprüft wurden die Browser-App, die JUCE-Shell unter Linux, der native Audiograph, die Offline-Kerne und die Cursor-Pfade.

## Architektur und Migration

| Schicht | Linux-Desktop | Auswirkung |
| --- | --- | --- |
| Oberfläche und Sessions | Die eingebettete WebKitGTK-Ansicht lädt dieselbe gebaute Browser-App über einen lokalen HTTP-Server. | Bedienung, Projekte und neue Browser-Funktionen bleiben auf einem gemeinsamen Stand. DOM, Canvas, JS-Thread und Compositor bleiben gemeinsame Engpässe. |
| Live-Audio | Ein Web-Audio-kompatibler JS-Shim steuert den C++-Graphen. JUCE betreibt das Audiogerät und den Plugin-Rack. Häufige Worklets haben native Implementierungen, weitere laufen in JavaScriptCore. | Eigene Gerätewahl und Puffergrößen sowie native MIDI-, LV2- und VST3-Integration schaffen einen echten Mehrwert. Die API-Kompatibilität erfordert eine dauerhaft getestete Übersetzungsschicht. |
| Web-Audio-Fallback | WebKit und GStreamer können weiterhin direkt ausgeben. Optional führt ein separater PCM-Transport das Signal in den nativen Rack. | Bessere Kompatibilität, aber zusätzliche Pufferung und Kopien im Rack-Fallback. |
| Offline-DSP | Stretch, Morphing, Extraktion, Timbre und Spektrogramm haben C++-Pfade. Der Browser verwendet JS bzw. für ausgewählte FFT-Pfade WASM. | Native Berechnung ist nützlich für lange oder parallele Jobs. Laststeuerung, Abbruch und Parameterparität brauchen eigene Tests. |

**Bewertung.** Die gemeinsame Oberfläche und der schrittweise Austausch von Audio- und DSP-Pfaden sind für ein Instrument dieser Größe sinnvoll. Die Trennung des Graphen von JUCE und der automatische Vergleich mit Chromium sind besonders solide. Die Ausführung ist teilweise noch Prototypenarbeit. Der Audiothread kann beim Anlegen von Knoten und Automationsereignissen Speicher reservieren und führt bei einzelnen Worklets JavaScript aus. Synchrone Uploads größerer AudioBuffer können die Oberfläche blockieren. Offline-Jobs starten teilweise eigene asynchrone Teilaufgaben ohne gemeinsames CPU-Budget. Plugin-Ausfälle können den gemeinsamen Prozess treffen.

Eine reine Desktop-Shell mit unverändertem Web Audio wäre einfacher zu warten, hätte aber weiterhin den Browser-Audiopfad oder einen PCM-Umweg in den Rack. Ein komplett natives UI könnte Display-Latenz und Ressourcenverbrauch besser kontrollieren. Es würde eine zweite Oberfläche mit eigener Interaktions- und Layoutlogik schaffen. Die bestehende Migration lohnt sich vor allem für Geräte, MIDI, Plugins und DSP. Für Flüssigkeit und Eingabelatenz lohnt es sich, zuerst die problematischen Pfade einzeln zu messen und zu begrenzen. Ein UI-Neubau wäre erst bei einem reproduzierbaren Compositor-Engpass gerechtfertigt.

## Korrekturen

- **Audiograph und JUCE.** Die Sampleratenumrechnung verarbeitet große Geräteblöcke in begrenzten Abschnitten. Teilquanten behalten alle Ausgabekanäle. Der Live-Pfad fasst laufende Reglerbewegungen weiterhin zusammen und bewahrt geplante Automationswechsel. Die Stream-Wiederverwendung setzt FIFO und Interpolator geschützt zurück. Alte Kontext-Ereignisse werden beim Schließen verworfen.
- **Lebenszyklen.** Die Bridge gibt nicht mehr referenzierte Buffer und Periodic Waves zur Freigabe an den Graphen. Bereits gestartete Quellen behalten ihre Daten. Abgeschlossene Medienaufnahmen beenden den PCM-Transfer. Eingehende MIDI-Ereignisse werden übermittelt, ohne das schreibgeschützte DOM-Feld `timeStamp` zu setzen. Rack-Presets bleiben nach Restore nicht in einer Referenzschleife hängen.
- **Offline-Kerne.** Der Hash des Morphing-Kerns verwendet definierte vorzeichenlose Arithmetik. Die Worker erfassen nur die benötigten Rasterparameter. Eine synthetische Stereodatei erzeugte identisches PCM, bei einem Lauf mit rund 18 % weniger maximalem RSS. Es gibt neue C++-Tests für Morphing, Spektrogramm, Stretch, Extraktion und Timbre.
- **Werkzeug-Cursor.** Forge begrenzt das Pinsel-Bitmap auf 2048 × 2048 Pixel und erhält den Hotspot. Die größte Kontur kann bei extremem Zoom etwas weicher erscheinen. Spectral Paint verwendet im Desktop die CSS-Cursor-Variante für geeignete kleine Werkzeuge. Wo der Pinsel in eine Nachbarspur ragen würde oder der Zeiger im überstehenden Bereich liegt, wird der korrekt beschnittene Canvas-Cursor verwendet.
- **Browser-Regressionen.** Sechs fehlerhafte Testdateien vom Ausgangspunkt wurden untersucht und korrigiert. Dazu gehörten veraltete Quelltextausschnitte und unvollständige DOM- und Cache-Fixtures. Die beiden Timbre-Pfade speichern einen 404 als lokalen Fallback, vorübergehende 503-Fehler bleiben wiederholbar.

## Latenz

Der Wellenstarter-Ball setzt die DOM-Transformation bereits im Mausereignis. Der auf das Tonraster eingerastete Y-Wert und die hörbare Glissando-Glättung sind beabsichtigte Effekte. Darstellung und Leuchten können durch unterschiedliche Zeichenpfade zeitlich auseinanderfallen. Der Browser und WebKit müssen DOM- und Canvas-Änderungen anschließend tatsächlich darstellen.

Kleine CSS-Cursor laufen über den Cursorpfad des Systems. Große Pinsel, Linsen, bestimmte gesperrte Stereoansichten und der Wellenstarter-Ball hängen vom Compositor ab. Ein GPU-fähiger Linux-Rechner kann im Automatikmodus die GPU-Zeichnung anfordern. Die Anwesenheit eines Render-Nodes garantiert keine erfolgreich beschleunigte Darstellung.

Der synthetische Test `native/desktop/tests/selftest_cursor.js` prüft X-Koordinate, Handler-Laufzeit und Zeit zum nächsten `requestAnimationFrame`. Er ist eine Regression gegen verzögert gesetzte Koordinaten. Für Maus-bis-Display sind ein physisches Eingabesignal und ein Bildschirmmitschnitt oder eine Hochgeschwindigkeitskamera erforderlich. Für Eingabe-bis-Ton braucht es zusätzlich Audioloopback. Der PCM-Player für MediaStream-Vermittlung startet nach 4096 Frames, also rund 85 ms bei 48 kHz. Dieser Vorlauf gehört zum Stream-Rundlauf. Der direkte native Ausgang hat eigene Geräte- und Graph-Puffer.

## Weiterer Plan

1. **Messung am Linux-Zielgerät.** Auf demselben Rechner und Bildschirm Chromium und JUCE/WebKitGTK mit festem Audio-Backend, Puffer und Bildwiederholrate vergleichen. Wellenstarter, kleiner CSS-Cursor, großer Forge-Pinsel und Spectral-Paint-Linse jeweils im Leerlauf sowie bei aktivem Spektrogramm und Plugin-Rack messen. Median, p95, Maximalwert, XRuns und Audio-Loopback erfassen.
2. **Echtzeitpfade begrenzen.** Audio-Graph- und Event-Speicher vorab reservieren, Arbeit je Audioblock begrenzen und Queue-Verlust und Queue-Alter sichtbar machen. Große Buffer außerhalb der UI synchronisationsarm bereitstellen. Die Blockzeit einschließlich Rack mit dem Gerätebudget vergleichen.
3. **Offline-Last und Parität.** Ein begrenzter Pool mit Abbruch auch während Analyse und Stretch. JS und C++ mit identischen Fixtures über Sample-Raten, Stereo, lange Aufnahmen und alle öffentlichen Optionen vergleichen. Native und JS-Parameter beim Stretch-Abgleich explizit dokumentieren.
4. **Plugin- und Session-Langzeittest.** Reale ALSA-, JACK- oder PipeWire-Geräte, mehrere VST3 und LV2, wiederholte Sessions, Hotplug und Wechsel zwischen 44,1 und 48 kHz. Danach je nach Messergebnis gezielt in WebKit-Rendering, Overlay oder Audiograph investieren.

## Reproduzierbare Prüfungen

- Node 22.24.0 mit `python3 tools/build.py --check`, `npm run typecheck`, `npm run lint` und `npm test`. 193 Regressionsdateien bestanden. 54 gezielte Tests wiederholten die Desktop-Bridge- und Cursor-Prüfungen. In Chromium 156 bestanden außerdem drei Power-Zyklen bei 700 und 1360 Pixeln, der Mischpulttest und Canvas-Skalierung bei DPR 1 und 2.
- Release-Build mit GCC 14, JUCE 9.0.7 und WebKitGTK/JavaScriptCoreGTK 2.52.6. `ctest --test-dir build --output-on-failure` prüft fünf Gruppen, einschließlich des großen Resampler-Blocks. Die separaten Sanitizer-Läufe für Resampling und Offline-DSP bestanden.
- `tools/native-ab/run_ab.js` verglich in 31 Szenen Audio-Samples aus Chromium und dem C++-Graphen einschließlich JavaScriptCore-Worklets. Alle Szenen erfüllten ihre jeweilige Toleranz. Der Analyser wich in der Stichprobe maximal um 0,064 dB ab. Der Timing-Test bestätigte den erwarteten Umgang mit einem spät eintreffenden Batch.
- Die Linux-Shell startete auf Xvfb mit Softwaredarstellung. JUCE meldete das virtuelle JACK-Gerät bei 48 kHz und 512 Frames. WebKitGTK lag im temporären Debian-Paketbaum. Eine lokale Bibliothek leitete ausschließlich die Pfade zum Start der WebKit-Unterprozesse auf diesen Paketbaum um.
- Start, Fensterwechsel, Zwischenablage, Export, nativer Ton, JavaScriptCore-Worklet und MediaStream-Rundlauf bestanden. Die gemessene Audiozeit entsprach im Wiederholungslauf der Wanduhr. Der Stretch-Aufruf durch die Web-Oberfläche lieferte 12 288 gültige Samples aus C++ für 8192 Eingangssamples beim Streckfaktor 1,5.
- Alle fünf Räume ließen sich ohne JavaScript-Fehler öffnen. Der Test beobachtete 14 Überschreitungen des nativen Renderbudgets und einen Maximalwert von 50,7 ms gegenüber 10,7 ms pro Geräteblock. Die Anteile von Cloud-Scheduling, Audio-Engine und Anzeige an dieser Dummy-JACK-Stichprobe sind unbestimmt. Der Fall braucht Messungen vor allem beim Raumwechsel.
- Der Web-Audio-Fallback spielte über `LSP Surge Filter Stereo` in den JUCE-Rack. Nach zwei Anlauf-Underruns hielt der Stream das geprüfte Zwei-Sekunden-Fenster ohne weitere Underruns. Sein adaptiver Puffer lag bei rund 109 ms. Derselbe LV2-Effekt lieferte beim Offline-Rendern aus der Shell gültige Stereo-PCM-Daten mit 8192 Frames. Für latenzkritisches Spielen ist der direkte native Graph der sinnvollere Pfad.

### Wellenstarter-Stichprobe

Je 60 synthetische Mausbewegungen im Live Room auf derselben Xvfb-Anzeige, ohne Hardware-Compositor-Messung.

| Auswertung | Chromium | Linux-Shell |
| --- | ---: | ---: |
| Synchroner Event-Handler, Median / p95 | 0,10 / 0,20 ms | 0,20 / 0,38 ms |
| Nächster Animationsframe, Median / p95 | 16,6 / 17,9 ms | 27,1 / 36,1 ms |
| Maximaler X-Positionsfehler sofort und im folgenden Frame | 0 px | 0 px |

Die Desktop-Ansicht aktualisierte ihren Ball im Handler korrekt. Der nächste Animationsframe kam in diesem Durchlauf trotzdem häufiger später als in Chromium. Das stützt die Beobachtung einer weniger flüssigen Desktop-Darstellung, obwohl kein Rückstand in den gesetzten Koordinaten sichtbar war. Die Werte hängen vom Cloud-Display und der jeweiligen Last ab.
