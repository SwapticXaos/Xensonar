# Prüffragen (28.12.2026)

Der Roman „Operation: Improvement“ dient hier als **Diagnosewerkzeug, nicht als Bauplan**. Er zeigt kaputte Systeme und bietet keine fertige Lösung an, auch der Ausbruch hat dort seinen Preis. Übertragbar sind deshalb Fragen. Die Antworten muss XenSonar selbst geben.

Dieses Dokument trifft keine Architekturentscheidung. Es ergänzt `BINDUNGS-AUDIT_2026-12-26.md`.

## Spielregeln

- **Eine Ähnlichkeit ist kein Befund.** Ein Befund zählt erst, wenn er sich an der laufenden App zeigen lässt. Bis dahin ist er ein Kandidat.
- **Eine Frage darf leer ausgehen.** Wer überall Zusammenhänge findet, prüft nicht mehr.
- **Jede Korrektur muss sich denselben Fragen stellen**, vor allem Frage 7.

## Die Fragen

| | Beobachtung im Roman | Frage an XenSonar | So prüfen |
|---|---|---|---|
| 1 | Wo Erinnerung fehlt, springt eine Standardidentität ein und hält sich für echt | Wo wird aus „unbekannt“ stillschweigend „normal“? | Angabe weglassen oder ungültig machen und lesen, was danach behauptet wird |
| 2 | Macht muss sich nicht erklären | Wo lehnt die App etwas ab, ohne zu antworten? | Aktion auslösen, die nicht gehen kann, und auf Text oder Rückgabewert achten |
| 3 | „Verbessern“ heißt Überschreiben | Welche Änderung löscht nebenbei eine frühere Entscheidung des Menschen? | Etwas einstellen, etwas anderes ändern, das erste nachsehen |
| 4 | Programme wirken im Hintergrund, ohne dass jemand davon weiß | Was klingt, ohne dass man es finden oder abstellen kann? | Werte im Klangcode suchen, die kein Bedienelement setzt |
| 5 | Eine Stelle entscheidet für alle | Wer besitzt eine Angabe, und wer darf sie noch ändern? | Schreibzugriffe zählen und zwei Kopien derselben Angabe vergleichen |
| 6 | Gewohnheit tritt als Naturgesetz auf | Welche Vorgabe stammt aus der Musikkultur oder aus Trainingsdaten und nicht aus einer Entscheidung? | Bei 12, 4/4, 120 BPM und Oktave fragen, wer das gewählt hat |
| 7 | Auch der unüberlegte Ausbruch richtet Schaden an | Was kostet die neue Freiheit: Wer ist zuständig, wie kommt man zurück, wer merkt einen Fehler? | Jede Lockerung einmal rückgängig machen |

Frage 6 gilt besonders für Code, den eine KI schreibt. Sie ergänzt fehlende Angaben gern mit dem Üblichen.

## Befunde und Korrekturen

| Frage | Vorher | Jetzt |
|---|---|---|
| 1 | Fehlte einem Melodic Loop die Stimmungsangabe, bekam er Linien in reiner Stimmung und den Namen „12edo“ | Name und Linien stimmen überein. Gibt es Linien, wird ihr Raster erkannt, sonst heißt es „unknown“ |
| 1, 3 | War das Raster eines Loops nicht in der Bibliothek, machte eine neue Basisfrequenz daraus 12-EDO. Aus 19 Stufen wurden 12, die Noten sprangen | Die gespeicherten Tonhöhen werden transponiert. Das Menü zeigt „Grid not in library · pitches kept“ |
| 3 | Eine neue Basisfrequenz setzte die gewählte Tonleiter auf „Chromatic“ zurück | Die Tonleiter bleibt. Ein anderes Raster beginnt weiter mit allen Stufen |
| 2 | Der Meta-Editor schloss sich, auch wenn der Drum- oder Bass-Editor die Quelle nicht öffnen konnte | Er bleibt offen und sagt es |
| 2 | `__XenSendToWaveEditor.navigate` gab nie eine Antwort | Rückgabe `opened`, `stayed`, `not-allowed` oder `no-answer` |
| 2 | Wer während einer Aufnahme beim Senden an den Wave Editor im Raum blieb, bekam erst nach 14 Sekunden eine falsche Fehlermeldung | Sofort die richtige: nichts gesendet, weil eine Aufnahme läuft |
| 1 | Ein gehaltener Nodal-Ton suchte die Zeigerposition an einer Stelle, die niemand beschreibt, und nahm still die Mitte. Mit „Loose“ hatte jeder Ton diese Klangfarbe, mit „Exact“ nur der erste | Die Klangfarbe folgt dem Zeiger, mit derselben Funktion wie bei allen anderen Klängen (`waveTimbreX`) |
| 2 | Der Körperklang des C11-Kerns erklang, meldete danach aber „nichts gesendet“: Ein still abgefangener Fehler gab seinen Platz im Stimmenbudget sofort frei | Er behält den Platz, bis er verklungen ist (gemessen etwa 480 ms statt 0) |

Tests: `tests/e2e/silent_answers.cjs`, für die beiden letzten Zeilen `tests/held_timbre_and_body_ticket.cjs`. Welche Räume `navigate` erlaubt, ist unverändert.

Zum Körperklang: Er braucht ein aktives Myzel außerhalb von Art Installation. Seit das Myzel beim Wechsel zu Nodal Sound Design einschläft, ist kein Weg mehr dorthin bekannt. Gemessen wurde deshalb mit künstlich eingeschaltetem Körperklang. Kommt er zurück, zählt er bei dichtem Spiel im Stimmenbudget mit, und andere Töne können früher abgelehnt werden.

## Kandidaten, noch nicht entschieden

- **Frage 1:** Steht im Live Room ein Raster, das es nicht gibt, zeigt die App nur dessen Kennung. Laut Code (`Kp`) rechnet sie dann mit 12 gleichen Stufen. Künstlich ausgelöst, der Klang wurde nicht gemessen, und offen ist, ob eine geladene Session dorthin führt.
- **Frage 6:** Die Archiv-Vorschau eines Melodic Loops spielt laut Code immer mit 120 BPM, weil `$n` kein Tempo weitergibt. An der App nicht geprüft.
- **Frage 6:** 62 Stellen ergänzen eine fehlende Taktangabe mit 4. Nicht einzeln geprüft, viele sind vermutlich harmlos.
- **Frage 4:** Fünf Mischwerte des Myzels ohne Regler: geprüft, siehe nächster Abschnitt. Beide Funde sind behoben.
- **Frage 5:** 36 Variablen werden aus einer fremden Datei beschrieben, siehe Bindungs-Audit.
- **Import-Bericht:** Die Zusammenfassung mischte deutsche Wörter in die englische Oberfläche. Behoben am 29.12.2026, `tests/ui_text_english.cjs` prüft es.

## Myzel-Werte, geprüft am 28.12.2026

Gemessen an der laufenden App, vor den Korrekturen unten. Die frühere Aussage „mindestens vier wirken im Klang“ stimmt nur für einen Sonderfall.

| Wert | Wirkt im normalen Betrieb? | Wirkung |
|---|---|---|
| `hybridBlend` (0,64) | Ja, in Art Installation | Zog den Grundton des Brummens Richtung 220 Hz: bei 330 Hz um etwa 90 Cent, bei 420 Hz um etwa 150 Cent. Zieht jetzt nur noch zu einem aktiven Knoten. Nur wenn der Bass-Grundton nicht fest eingestellt ist |
| `weaveBlend`, `constellationBlend`, `driveAmount` | Nein | Wirken nur auf die alte Myzel-Stimme, siehe unten |
| `driveResponse` | Nein | Wird nirgends gelesen |

- **Der Zielton war ein Ersatzwert (Frage 1), behoben.** Gedacht war der stärkste Knoten im Feld. Die Knoten verlieren aber mit der Vorgabe `slimLayers` 0,8 schneller Energie, als der Ball sie auflädt (Grenze laut Formel etwa 0,36). Deshalb blieb das Ziel in allen Messungen auf der festen Vorgabe von 220 Hz, auch nach acht Ringwellen. Mit „Layer-Slimness“ auf 20 % übernahmen die Knoten: Das Ziel wechselte zwischen 248 und 413 Hz. Seit dem 29.12.2026 gibt es ohne aktiven Knoten keinen Zug mehr: Der Grundton folgt dem Ball. Ein aktiver Knoten zieht wie bisher. Test: `tests/myzel_node_pull.test.cjs`.
- **Klang ohne Schalter (Frage 4), behoben.** Wer in Art Installation das Tor öffnete und zu Nodal Sound Design wechselte, hörte das Brummen weiter. Mit Power kamen die alte Myzel-Stimme und der Resonanzkörper dazu, und einen Schalter gab es dort nicht. Jetzt schläft das Myzel beim Wechsel ein, und das Tor ist bei der Rückkehr geschlossen. Test: `tests/e2e/nodal_sounddesign_silent.cjs`.
- **Ergänzung zu `PATCH_DEAD-MYZEL-01.md`:** Dort entfernt wurde nur die Farbstimme `vpe`. Die ältere Stimme, die der Rhythmus-Takt steuert (`applyMyzelLayerStep`), war auf dem genannten Weg erreichbar. Seit der Korrektur ist kein Weg zu ihr mehr bekannt, damit wirken `weaveBlend`, `constellationBlend` und `driveAmount` nirgends hörbar. Entfernt ist sie nicht.

## Funde beim Typisieren, 30.12.2026

Beim Beschreiben der Datenstrukturen aufgefallen, alle schon vorher vorhanden, **noch keiner behoben**. „Code“ heißt: am Quelltext nachgelesen, an der App nicht ausprobiert. „Simuliert“ heißt: mit dem echten Quelltext außerhalb der App ausgeführt.

| Fund | Was man merkt | Ort | Beleg |
|---|---|---|---|
| Additiver Paket-Import überschreitet die Grenze von 48 Nodal-Instrumenten | Die ganze Bibliothek gilt als ungültig: Instrumente sind nicht mehr sichtbar, Speichern und Löschen scheitern | `package_station/01` `mergeCollectionJson`, `nodal/03_library.js` `validate` | simuliert |
| Donor-Werkstatt ohne Donor, aber mit alten Markierungen | Notfall-Seite „XenSonar needs recovery“ | `rooms/05_lab_donor_workshop_dialog.js` `analysisSection` | Code |
| Aufnahme im Desktop-Ordner bei voller Platte | Abgeschnittene Datei gilt als vollständig | `package_station/03` `streamMasterRecording` | Code |
| Import von JSON-Paketen vergisst eingefrorene Noten | Stumme Noten ohne Hinweis; `.xenpack` ist nicht betroffen | `app/forge/03` `wO` | Code |
| PsyBass „Follow tuning“ | Live spielt weiter Halbtöne, Editor und Vorhören folgen der Stimmung | `rhythm/04b` `bIe` | simuliert |
| Schwarmdeuter „Density“ | Der Regler hat keine Wirkung | `runtime/instrument/09c`, `densityBias` | Code |
| Klick in die Melodic-Zeitleiste, während nur die Drum-Vorschau läuft | Die Drums springen, die Melodie startet nicht | `rooms/05`, `rooms/06`, `drumPreviewOnly` | Code |
| Sitzungs-Export der Zwei-Donor-Werkbank bei unbestätigten Markierungen | Technische Fehlermeldung statt Hinweis, keine Datei | `rooms/04_lab_dual_donor_workbench.js` `exportSession` | Code |
| Inventar, „Details“ bei Einträgen der laufenden Sitzung | Immer „Unknown entry source.“ | `package_station/01` | Code |
| Gehaltene Nodal-Taste | Rechnet die Note bei jedem Bild neu, nicht hörbar | `nodal/12_surface_runtime.js`, `signature` ohne Tempo-Version | simuliert |
| Gescheiterte Vorbereitung eines Nodal-Haltetons | Halteton bleibt stumm, bis das Instrument neu gewählt wird; selten | `nodal/12_surface_runtime.js` `prepareHold` | simuliert |
| Collective Memory ausschalten | Fehler in der Konsole; drei Aufräumschritte können ausfallen | `runtime/instrument/02`, `collectiveMemoryFramesRef` | Code |
| Lautstärke ziehen, während eine einzelne Nodal-Note vorgehört wird | Die Bewegung geht verloren; schmales Zeitfenster | `rooms/03b`, `liveTrackVolumes` | Code |

## Wohin die Konsolidierung zeigt (Arbeitshypothese)

Der Roman stellt die Diagnose, XenSonar ist der spätere Versuch einer Antwort. Aus den Befunden lässt sich ablesen, wie sie aussehen könnte: **Fest ist der Umgang miteinander, nicht die Musik.**

- Unbekanntes bleibt als unbekannt sichtbar.
- Eine Ablehnung bekommt eine Antwort.
- Eine Änderung lässt frühere Entscheidungen stehen, die sie nicht betrifft.
- Jede Angabe hat einen Besitzer, darf aber viele Leser haben.

So kann vieles offen bleiben, ohne dass die Zuständigkeit verschwimmt. Ob das trägt, entscheidet sich am Instrument.
