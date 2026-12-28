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

Test: `tests/e2e/silent_answers.cjs`. Welche Räume `navigate` erlaubt, ist unverändert.

## Kandidaten, noch nicht entschieden

- **Frage 1:** Steht im Live Room ein Raster, das es nicht gibt, zeigt die App nur dessen Kennung. Laut Code (`Kp`) rechnet sie dann mit 12 gleichen Stufen. Künstlich ausgelöst, der Klang wurde nicht gemessen, und offen ist, ob eine geladene Session dorthin führt.
- **Frage 6:** Die Archiv-Vorschau eines Melodic Loops spielt laut Code immer mit 120 BPM, weil `$n` kein Tempo weitergibt. An der App nicht geprüft.
- **Frage 6:** 62 Stellen ergänzen eine fehlende Taktangabe mit 4. Nicht einzeln geprüft, viele sind vermutlich harmlos.
- **Frage 4:** Fünf Mischwerte des Myzels haben keinen Regler, mindestens vier wirken im Klang. Erst hören, dann entscheiden.
- **Frage 5:** 36 Variablen werden aus einer fremden Datei beschrieben, siehe Bindungs-Audit.

## Wohin die Konsolidierung zeigt (Arbeitshypothese)

Der Roman stellt die Diagnose, XenSonar ist der spätere Versuch einer Antwort. Aus den Befunden lässt sich ablesen, wie sie aussehen könnte: **Fest ist der Umgang miteinander, nicht die Musik.**

- Unbekanntes bleibt als unbekannt sichtbar.
- Eine Ablehnung bekommt eine Antwort.
- Eine Änderung lässt frühere Entscheidungen stehen, die sie nicht betrifft.
- Jede Angabe hat einen Besitzer, darf aber viele Leser haben.

So kann vieles offen bleiben, ohne dass die Zuständigkeit verschwimmt. Ob das trägt, entscheidet sich am Instrument.
