# Afferent im Live Room · Was soll beim Wechsel des Trägers gleich bleiben?

Entscheidungsvorschlag für den Forschungsbranch. Geprüft am Live Room aus dem gemeinsamen Stand e6c32922 und an den Änderungen bis origin/main d12e84b7. Die eigenständige Hörstudie nutzt Afferent. Sie greift weder in eine laufende Session noch in die Audioausgabe der App ein.

## Die musikalische Entscheidung

Zweimal lande ich auf demselben Ton, einmal über einen fallenden, einmal über einen steigenden Weg. Beim dritten Mal ändere ich im letzten Moment die Richtung. Ein gutes Instrument lässt mich den Weg in der Klangfarbe hören und die Erwartung im nächsten Moment brechen. Kann ich den dritten Ton kaum noch weglassen, weil die Maschine ihn schon stellvertretend spielt, hat sie die musikalische Entscheidung übernommen.

Quines Netz ist hier eine Methode zur Revision von Annahmen. Im Konfliktfall frage ich, was bei einer Änderung sonst noch seine Bedeutung verlöre. Eine Änderung am Raster beträfe Spielgefühl, Root Follow, importierte Stimmungen und die Übertragung in die Material Forge. Eine Änderung am Ausschwingen einer ausdrücklich gewählten Stimme hat einen kleineren Radius. Auch die zentrale Annahme der Spielhoheit bleibt prüfbar. Im Duett kann es gerade erwünscht sein, dass das Instrument widerspricht. Diese Entscheidung muss der Musiker treffen können.

| Annahme | Was bei einem Konflikt zu erhalten wäre | Was sich ändern darf |
| --- | --- | --- |
| Freie Tonhöhe | Ton unter dem Finger, gewählte Stimmung, Periode, Mutes und Free-Spiel | Eine Geste kann als Folge offener Stufen oder als Folge von Frequenzverhältnissen weiterleben. |
| Freie Zeit | Der Anschlag wartet auf keinen Analysetick. Ungerade Unterteilungen, Rubato und Stopps behalten ihre Wirkung. | Erwartungszeiten können aus gespielten Abständen entstehen. Bei bewusster Temposynchronisation lassen sie sich in Beatpositionen ausdrücken. |
| Autorschaft | Die Person entscheidet über gehaltene Töne, Pausen, Glissandi und das Ende der Phrase. | Der Klangkörper darf seine Vorgeschichte bewahren. Erst in einer eigenen Spielweise darf er selbst anschlagen. |
| Klangidentität | Ein gewähltes Instrument hat ein bestimmtes Material und eine bestimmte Artikulation. | Auch die Reaktion auf eine vertraute Bewegung kann ein Bestandteil des Instruments sein. |
| Wiederholbarkeit | Ein gespeicherter Take und eine wiedergeöffnete Session haben eine benennbare Herkunft. | Klangrezept, gelernte Beziehung und der tatsächlich gespielte Take dürfen unabhängig erhalten werden. |
| Raumgrenzen | Particles, Fretboard und Residents dürfen im selben Augenblick in verschiedenen Stimmungen stehen. | Dieselbe Beziehung kann mit Zustimmung in einer anderen Stimme erscheinen. Diese Stimme bestimmt ihre Tonhöhen. |

Entscheidend ist der Unterschied zwischen einer physikalischen und einer musikalischen Aussage. Eine normerhaltende Übertragung in einen anderen Resonator kann eine neue Tonhöhe hörbar machen. Ein fehlender Note-on ist keine Garantie für eine gehörte Pause. Umgekehrt kann selektive Dämpfung die wahrgenommene Tonhöhe verändern, obwohl keine neue Oszillatorfrequenz hinzukommt.

## Hörprobe

Im Ordner research/afferent erzeugt `node build.cjs` zusätzlich `build/Afferent-Projection.html`. **A · B · C hören** starten. In der Studie ist die Erwartung absichtlich vorgegeben. So hängt das Urteil über den Klang nicht davon ab, ob das Lernverfahren die Geste erkannt hat.

1. Referenz ist das 31-EDO-Raster Harmonic Minor der geprüften Live-Session. Die offenen Systemstufen sind 0, 5, 8, 13, 18, 21 und 28. Die Studie verwendet 220 Hz als Anker. Von der Root aus sind drei offene Schritte aufwärts 13/31 einer Oktave.
2. Die Mitte wird eine offene Stufe tiefer gelegt. Die gespielten Töne liegen bei 164,51 und 205,73 Hz. Stufentreu liegt das Ziel bei 263,09 Hz. Verhältnistreu liegt es bei 275,12 Hz. Beide Lesarten sind musikalisch begründbar. Der Abstand von 77,42 Cent ist eine Konsequenz der gewählten Beziehung.
3. **Auf der Root** wählen. Die beiden Lesarten fallen für die Referenzstimmung zusammen. Dann die Richtung drehen oder die Periode auf 13 EDT umstellen. Die Studie zählt vorzeichenbehaftet über Periodengrenzen. Sie benutzt die acht internen Bahnen ausschließlich als verfügbare Schwingungszustände.
4. A lässt den Klang frei ausklingen. B dämpft während 450 ms jene vorhandenen Teiltöne schneller, die weit von Harmonischen des erwarteten Ziels entfernt liegen. C rotiert komplexe Modenzustände zwischen zwei Resonatoren. Alle drei bekommen zwei Anschläge im Abstand von 280 ms. Die Signale haben dieselbe Verstärkung und liegen räumlich in der Mitte. Bei Tiefe null sind sie identisch.

Die Setzung eines harmonischen Ziels in B ist eine **weitere revidierbare Annahme**. Sie passt zu dieser Hörprobe. Ein metallischer Nodal-Körper, eine Glocke oder ein Donor hat eigene Resonanzspitzen. Im echten Instrument sollten die Zielmoden aus seinem Klangrezept kommen. Sonst würde ausgerechnet das neue Werkzeug inharmonisches Material an einen harmonischen Maßstab anpassen.

## Einbau, vom Spiel aus gedacht

**Raum I.** Im vorhandenen Instruments-Streifen bleibt die Auswahl des Klangs maßgeblich. Nur bei einem geeigneten Klang öffnet ein kleiner Schalter „Resonance“ an der Keyboard-Zeile eine kompakte Karte. Der Schalter zeigt Aus oder die aktuelle Tiefe. Die Karte enthält die Klangreaktion „Colour / Sympathetic“, eine Tiefe sowie „Learn / Freeze / Clear“. „Follow steps / Keep ratio“ erscheint nur, wenn beide Deutungen möglich sind. Eine gehaltene Vergleichstaste in der Karte nimmt die Reaktion vorübergehend zurück. Keine neue globale Taste, keine zusätzliche Leiste. Die in der Hörstudie sichtbaren Linien gehören in die Erklärung. Im Auftritt genügt bei Bedarf ein kurzes Aufleuchten am Rand der Zielhöhe. Cursor, Ball, Snap und Mutes bleiben unangetastet.

**Raum III.** Im Nodal Sound Designer wird die Reaktionsweise des Klangkörpers festgelegt. Das vorhandene Memory Window beschreibt räumliche Konstellationen. Die gerichtete Folge zweier Spielkontakte ist eine andere Information. Beide können dieselbe Dämpfung beeinflussen, müssen aber unabhängig abschaltbar sein. Die Nodal-Gerätematrix führt Wave Starter als Ziel, Keyboard derzeit nicht. Ein sichtbarer Eintrag in einer Matrix belegt noch keinen aktiven Audiopfad. Für den ersten Versuch einen einzelnen geeigneten Nodal-DSP-Klang auf Keyboard wählen. PCM-, G2- und sonstige Wiedergabepfade besitzen nicht automatisch zugängliche Modenzustände. Dort bleibt der Schalter zunächst aus. Keine zweite Synthese parallel beimischen.

**Raum II.** Eine Melodic-Loop-Figur könnte später über „Use as imprint“ Beziehungen vormachen. Bei polyphonen Figuren wählt die Person eine Stimme. Aus gleichzeitig klingenden Akkordtönen folgt keine Reihenfolge. Derselbe Verlauf kann dann dreierlei bedeuten. Als Carrier bestimmt er die Figur, als Donor liefert er Klangmaterial, als Prägung verändert er die Reaktion auf das, was tatsächlich gespielt wird. Das knüpft an den A→A′-Versuch im Wave Editor an. Ein nützlicher Rückweg wäre, aus der gespielten Abweichung eine neue Variation zu gewinnen. Vorhersagen werden nie automatisch zum eigenen Trainingsmaterial.

**Aufnahme.** Loop-Rec soll genau den gehörten Keyboard-Klang erfassen. Deshalb bleibt die Stimme auf dem vorhandenen Lane-Eingang. Ein zusätzlicher Abgriff am Master würde das Verhältnis zu EQ, Stems und anderen Spuren verändern. Klangrezept, explizit eingefrorene Prägung und gedrucktes Audio erfüllen unterschiedliche Zwecke. Ein Loop wird bei erneuter Wiedergabe nicht unbemerkt zum Lehrer. Eine automatische Antwort darf weder Root Follow noch globale Transposition oder Bass steuern.

## Grenzen für den ersten Live-Versuch

- Den akzeptierten Spielkontakt am Eigentümer der Stimme beobachten. Spielquelle, Gestenkennung mit Generation, Audiozeit, tatsächlich aufgelöste Hz, optional die offene Stufe mit Periodenlage und die Version der Stimmung festhalten. Keine neue Tastatur- oder Mausbehandlung. Gleichzeitige Eingaben und Hold-Wiederholungen von einer neuen Geste unterscheiden. Zwei gehaltene Stimmen plus Mausglissando dürfen keine erfundene Melodie trainieren.
- Die heutige Afferent-Tabelle speichert relative Bahnverschiebungen modulo acht. +3 und −5 sind daraus nicht unterscheidbar. Alte Prägungen weder automatisch als Tonstufen importieren noch als Intervalle deklarieren. Für neue Prägungen vorzeichenbehaftete Abstände, Frequenzverhältnisse und Zeitabstände getrennt beobachten. In Free ausschließlich kontinuierliche Verhältnisse verwenden. Bei leerem Raster, veralteter Zuordnung oder unklarer Stimmführung auf eine Antwort verzichten.
- Die Wahrscheinlichkeitsentscheidung darf den direkten Anschlag nie verzögern. Für den ersten Schnitt nur dessen Abklingverlauf beeinflussen. Bei Richtungsbruch die Kopplung ausblenden und keine nachträgliche Korrektur anschlagen. Bereits verlorene Schwingung lässt sich dadurch nicht zurückholen. Release respektiert die Hüllkurve. Panic, Raumwechsel und Stimmneuvergabe verwerfen veraltete Erwartungen.
- Kein zweiter Audiokontext, kein zusätzlicher Gerätetreiber, kein neues Zeitraster für Eingaben. Lösung im bestehenden Prozessor mit vorbereiteten Koeffizienten, festem Speicher und bestehender Lastzulassung prüfen. Die Forschungs-App mit eigener Achtsekunden-Uhr und Nachrichten pro Tick ist dafür keine direkt einsetzbare Laufzeit. Bei abgeschalteter Funktion bleibt das bisherige Verhalten erhalten.
- Erst nach dem Keyboard-Test den Wave Starter betrachten. Seine kontinuierliche Bewegung braucht Wendepunkte, Haltephasen und eine Toleranz gegen Zittern. Eine Folge von Pointer-Frames wäre abhängig von Bildschirm und Abtastrate. Particles und Myzel können später reagieren, sollten zunächst keine zusätzlichen Trainingsquellen sein.

## Woran die Idee scheitern könnte

Eine neue Spielweise muss mehr leisten als ein kürzeres Decay. Für den nächsten Hörtest B mit gleich lauter, zeitlich ähnlich abklingender Breitbanddämpfung und mit vertauschten Erwartungen vergleichen. Die Zielrichtung verdecken. Fragen, welche Fortsetzung vorbereitet wirkt und ob ein ungespielter Ton gehört wurde. Danach die erwartete Fortsetzung bewusst verweigern. Wenn die Musiker ihre Pausen verlieren oder nur den Lautstärkeunterschied benennen, die Zuordnung überarbeiten. Eine neue Stimme erst als ausdrücklich gewähltes Duett untersuchen. Für eine Live-Freigabe fehlen Last- und Latenzmessungen sowie ein Hörtest auf Zielhardware.

### Nachprüfbare Anker

- [Freiheit, Zeit und Eigentümerschaft](../../docs/HOT_COLD_CONTRACT.md), [Live Room](../../docs/LIVE_ROOM_ARCHITECTURE.md), [paralleles Glissando](../../docs/PATCH_HOLD-GLISS-01.md), [Lane und Loop-Rec](../../docs/PATCH_LIVE-LANE-01.md)
- [LiveGrid.snapshot und subscribe](../../src/post-oct/038-xen-grid-modes.js), [Zeitabbildung](../../src/rhythm/liveTempoMap.js)
- [Nodal-Gerätematrix](../../src/ts/nodal/nodalDeviceMatrix.ts), [Nodal-Kernel](../../src/nodal/02_synthesis_kernel.js), [Zulassung und Stimmen](../../src/nodal/04b_live_player_and_admission.js)
- [A→A′](../../docs/CODEX_INVITES_CLAUDE_AND_GEMINI.md), [Afferent-Gedächtnis](memory.ts), [Hörversuch](projection.ts)
