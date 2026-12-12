# Folgemessung für Browser und Linux

Ausgangspunkt ist der [erste Auditlauf](AUDIT_BROWSER_LINUX_2026-12-12.md) auf `ac7679a`. Die Folgemessung konzentriert sich auf die Reproduzierbarkeit der Cursor-Daten und die Ursache der Audio-Budgetüberschreitungen.

## Messung wiederholen

Der Cursor-Test startet beide Anwendungen nacheinander auf derselben Linux-Anzeige und wechselt die Reihenfolge zwischen den Durchläufen. Er gibt pro App und Runde eine JSON-Zeile aus. Chromium erhält ein frisches Browserprofil und die Shell getrennte Konfigurations- und Cache-Verzeichnisse. Die erste Runde ermittelt die nutzbare Größe der Desktop-Ansicht und verwendet dieselbe Größe und Pixeldichte in Chromium. Die Werte werden für jede Runde geprüft und ausgegeben.

```bash
node tools/native-ab/cursor_bench.cjs /path/to/XenSonar 3
```

Der Test setzt synthetische Mausbewegungen und misst die Dauer der synchronen Verarbeitung sowie die Zeit bis zum nächsten Animationsframe. X-Abweichungen werden sofort und im folgenden Frame erfasst. Eine Messung von Eingabe, Compositor und Display in einem gemeinsamen Zeitbezug braucht einen separaten Aufbau. Bei den Werkzeug-Cursorn sind der kleine CSS-Cursor, der große Forge-Pinsel und die Spectral-Paint-Linse getrennt zu messen.

Linux kann mit `XEN_DESKTOP_MEASURE_THREAD_CPU=1` zusätzlich die CPU-Zeit des nativen Audio-Renderblocks ausweisen. Die Werte erscheinen unter `nativeTiming` im Rack-Zustand und im Report von `selftest_rooms_native.js`. Die Diagnose ist standardmäßig aus.

| Feld | Bedeutung |
| --- | --- |
| `measuredBlocks` | Anzahl der gemessenen Blöcke mit aktiven nativen Kontexten |
| `cpuOverruns` | CPU-Zeit des Audiothreads überschritt die Blockfrist inklusive 5 % Toleranz |
| `wallOnlyOverruns` | Nur die verstrichene Zeit überschritt die Frist |
| `maxThreadCpuMs` | Höchste beobachtete CPU-Zeit eines Blocks |
| `maxBlockOffCpuMs` | Größte beobachtete Differenz zwischen verstrichener Zeit und Thread-CPU-Zeit, innerhalb desselben Blocks |

Die Maxima können aus verschiedenen Blöcken stammen. Zeit außerhalb der CPU umfasst unter anderem Verdrängung durch den Scheduler, blockierte Operationen und virtuelle CPU-Zuteilung. Die Messstelle umfasst den nativen Graphen und seine Ausgabe im Host. Die Ausführung nachgeschalteter JUCE-Plugins, der Treiber und der physische Ausgang sind weiter separat zu messen.

## Stretch beim Beenden abbrechen

Der Stretch-Kern prüft das Abbruchsignal bei Transientenanalyse, Filterung, Bandverarbeitung, Resampling und Formanterhalt. Beim Beenden der Shell schließt der native Endpunkt die Anfrage mit dem gleichen Status ab wie andere abgebrochene DSP-Operationen. Tests decken den Abbruch vor dem Start, während der Analyse und im parallelen Band-Worker ab. Die Prüfung umfasst das Beenden der Shell. Ein allgemeiner Abbruch bei geschlossenen Browser-Anfragen und ein zwischen Offline-Kernen geteilter Pool sind weitere Arbeit.

## Gemessene Renderblöcke

Zwei Raumläufe auf Xvfb, JACK-Dummy, 48 kHz, 512 Samples pro Block. Die reguläre Blockfrist betrug 10,67 ms. Alle fünf Räume öffneten sich ohne Seitenfehler, und der native Stretch lieferte weiterhin 12 288 gültige Ausgabeframes.

| Raumlauf | Gemessene Blöcke | Fristüberschreitungen mit zu hoher CPU-Zeit | Fristüberschreitungen nur nach verstrichener Zeit | Maximale CPU-Zeit | Maximale verstrichene Zeit |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 2325 | 14 | 2 | 42,0 ms | 54,1 ms |
| 2 | 2408 | 9 | 4 | 129,7 ms | 189,9 ms |

In dieser Stichprobe überschritt die CPU-Zeit selbst bei 23 von 29 Fällen die Frist. Die Umgebung kann die Ausreißer verstärken, erklärt sie aber nicht allein durch angehaltene Ausführung. Als nächsten Eingriff sollten die teuersten Vorgänge im Audiothread zugeordnet werden, insbesondere eingehende Graphänderungen, Worklet-Initialisierung und DSP-Rendern. Die Lebenszyklen sind zu berücksichtigen, bevor ein hartes Limit die Verarbeitung von zusammengehörigen Start-, Verbindungs- und Automationsbefehlen über mehrere Blöcke verteilt.

## Gemessene Cursor-Frames

Drei Runden je App mit 60 Bewegungen, 1528 × 928 CSS-Pixel, DPR 1 und Xvfb. Die Ballkoordinate hatte in allen Runden sofort und im folgenden Frame keinen messbaren X-Fehler.

| Runde | Chromium Median / p95 | Linux-Shell Median / p95 |
| --- | ---: | ---: |
| 1 | 16,4 / 17,8 ms | 23,0 / 32,5 ms |
| 2 | 16,5 / 21,7 ms | 29,8 / 36,8 ms |
| 3 | 16,4 / 23,8 ms | 22,4 / 49,8 ms |

Die Werte messen die Zeit bis zum nächsten Animationsframe. Der synchrone Maus-Handler blieb in beiden Apps in allen Runden beim p95 unter 0,9 ms. Der zusätzliche Desktop-Rückstand lag in diesem Aufbau vor allem zwischen der gesetzten Ballposition und dem nächsten Frame. Physische Bildschirm-Latenz und Werkzeug-Cursor unter Zeichenlast benötigen einen separaten Test.
